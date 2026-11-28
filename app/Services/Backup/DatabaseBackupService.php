<?php

namespace App\Services\Backup;

use App\Services\Alert\OperationalAlertNotifier;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Process;
use Illuminate\Support\Facades\Storage;
use RuntimeException;
use Throwable;

// Cópia diária do banco (mysqldump compactado), guardada no servidor e, se configurado, num
// disco externo. Falha vira alerta crítico; backup só local vira alerta de aviso.
class DatabaseBackupService
{
    public const TYPE_FAILED = 'database_backup_failed';

    public const TYPE_LOCAL_ONLY = 'database_backup_local_only';

    public function __construct(
        private readonly OperationalAlertNotifier $notifier,
    ) {}

    /** @return string caminho da cópia no disco local */
    public function run(): string
    {
        try {
            $path = $this->dumpToLocalDisk();
            $this->sendToRemoteDisk($path);
            $this->prune(config('backup.local_disk'), (int) config('backup.keep_days'));

            if ($remote = config('backup.remote_disk')) {
                $this->prune($remote, (int) config('backup.remote_keep_days'));
            }
        } catch (Throwable $e) {
            $this->notifier->raise(
                OperationalAlertNotifier::MODULE_SISTEMA,
                self::TYPE_FAILED,
                'critical',
                'Backup do banco de dados falhou',
                'A cópia diária do banco não foi feita: '.$e->getMessage().'. Sem backup, uma falha no servidor pode causar perda irreversível de dados.',
            );

            throw $e;
        }

        $this->notifier->resolve(OperationalAlertNotifier::MODULE_SISTEMA, self::TYPE_FAILED, notes: 'Resolvido automaticamente: o backup voltou a ser feito.');
        $this->flagLocalOnly();

        return $path;
    }

    private function dumpToLocalDisk(): string
    {
        $disk = Storage::disk(config('backup.local_disk'));
        $path = trim(config('backup.path'), '/').'/db-'.now()->format('Y-m-d-His').'.sql.gz';
        $disk->makeDirectory(dirname($path));

        $raw = $disk->path($path.'.tmp');

        try {
            $this->dump($raw);
            $this->gzip($raw, $disk->path($path));
        } finally {
            @unlink($raw);
        }

        if (! $disk->exists($path) || $disk->size($path) === 0) {
            throw new RuntimeException('o arquivo do backup ficou vazio');
        }

        return $path;
    }

    private function dump(string $target): void
    {
        $name = config('backup.connection');
        $connection = config("database.connections.{$name}");

        if (! $connection) {
            throw new RuntimeException("conexão de banco \"{$name}\" não configurada");
        }

        if ($connection['driver'] === 'sqlite') {
            if (! is_file($connection['database']) || ! copy($connection['database'], $target)) {
                throw new RuntimeException('não foi possível copiar o banco SQLite');
            }

            return;
        }

        if (! in_array($connection['driver'], ['mysql', 'mariadb'], true)) {
            throw new RuntimeException("driver {$connection['driver']} sem suporte a backup");
        }

        // A senha vai por variável de ambiente para não aparecer na lista de processos.
        $result = Process::env(['MYSQL_PWD' => (string) ($connection['password'] ?? '')])
            ->timeout(1800)
            ->run([
                'mysqldump',
                '--single-transaction',
                '--quick',
                '--routines',
                '--triggers',
                '--no-tablespaces',
                '--default-character-set=utf8mb4',
                '--host='.($connection['host'] ?? '127.0.0.1'),
                '--port='.($connection['port'] ?? 3306),
                '--user='.($connection['username'] ?? ''),
                '--result-file='.$target,
                $connection['database'],
            ]);

        if ($result->failed()) {
            throw new RuntimeException('mysqldump falhou: '.trim($result->errorOutput() ?: $result->output()));
        }
    }

    private function gzip(string $source, string $target): void
    {
        $in = fopen($source, 'rb');
        $out = gzopen($target, 'wb6');

        if (! $in || ! $out) {
            throw new RuntimeException('não foi possível compactar o backup');
        }

        while (! feof($in)) {
            gzwrite($out, fread($in, 1024 * 1024));
        }

        fclose($in);
        gzclose($out);
    }

    private function sendToRemoteDisk(string $path): void
    {
        $remote = config('backup.remote_disk');

        if (! $remote) {
            return;
        }

        $stream = Storage::disk(config('backup.local_disk'))->readStream($path);

        try {
            if (! Storage::disk($remote)->writeStream($path, $stream)) {
                throw new RuntimeException("não foi possível enviar a cópia para o disco externo \"{$remote}\"");
            }
        } finally {
            if (is_resource($stream)) {
                fclose($stream);
            }
        }
    }

    private function prune(string $diskName, int $keepDays): void
    {
        $disk = Storage::disk($diskName);
        $limit = now()->subDays(max(1, $keepDays));

        collect($disk->files(trim(config('backup.path'), '/')))
            ->filter(fn (string $file) => str_ends_with($file, '.sql.gz'))
            ->filter(fn (string $file) => Carbon::createFromTimestamp($disk->lastModified($file))->lt($limit))
            ->each(fn (string $file) => $disk->delete($file));
    }

    private function flagLocalOnly(): void
    {
        if (config('backup.remote_disk')) {
            $this->notifier->resolve(OperationalAlertNotifier::MODULE_SISTEMA, self::TYPE_LOCAL_ONLY);

            return;
        }

        $this->notifier->raise(
            OperationalAlertNotifier::MODULE_SISTEMA,
            self::TYPE_LOCAL_ONLY,
            'warning',
            'Backup guardado só no próprio servidor',
            'O backup diário está sendo feito, mas fica apenas neste servidor: se ele for perdido, as cópias vão junto. Configure BACKUP_REMOTE_DISK com um disco externo (ver LANCAMENTO.md).',
            respectIgnored: true,
        );
    }
}
