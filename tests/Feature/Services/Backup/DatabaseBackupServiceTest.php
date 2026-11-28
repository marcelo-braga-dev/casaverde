<?php

use App\Models\Alert\OperationalAlert;
use App\Services\Backup\DatabaseBackupService;
use Illuminate\Process\PendingProcess;
use Illuminate\Support\Facades\Process;
use Illuminate\Support\Facades\Storage;

describe('Backup do banco de dados', function () {

    beforeEach(function () {
        Storage::fake('local');
        config([
            'backup.connection' => 'mysql',
            'database.connections.mysql.database' => 'gdsolar',
            'database.connections.mysql.username' => 'gd',
            'database.connections.mysql.password' => 'segredo',
        ]);
    });

    function fakeDump(): void
    {
        Process::fake(function (PendingProcess $process) {
            $target = collect($process->command)->first(fn ($arg) => str_starts_with($arg, '--result-file='));
            file_put_contents(substr($target, strlen('--result-file=')), "-- dump\nCREATE TABLE users (id int);\n");

            return Process::result();
        });
    }

    it('dumps the database compressed, without the password in the command line', function () {
        fakeDump();

        $path = app(DatabaseBackupService::class)->run();

        Storage::disk('local')->assertExists($path);
        expect(gzdecode(Storage::disk('local')->get($path)))->toContain('CREATE TABLE users');

        Process::assertRan(fn (PendingProcess $process) => $process->environment['MYSQL_PWD'] === 'segredo'
            && ! in_array('segredo', $process->command, true)
            && in_array('--single-transaction', $process->command, true));
    });

    it('warns while copies are kept only on the server and sends them to the remote disk when configured', function () {
        fakeDump();

        app(DatabaseBackupService::class)->run();

        expect(OperationalAlert::where('type', DatabaseBackupService::TYPE_LOCAL_ONLY)->where('status', 'open')->exists())->toBeTrue();

        Storage::fake('offsite');
        config(['backup.remote_disk' => 'offsite']);

        $path = app(DatabaseBackupService::class)->run();

        Storage::disk('offsite')->assertExists($path);
        expect(OperationalAlert::where('type', DatabaseBackupService::TYPE_LOCAL_ONLY)->where('status', 'open')->exists())->toBeFalse();
    });

    it('deletes copies older than the retention period', function () {
        fakeDump();
        Storage::disk('local')->put('backups/db-antigo.sql.gz', 'x');
        touch(Storage::disk('local')->path('backups/db-antigo.sql.gz'), now()->subDays(20)->getTimestamp());

        app(DatabaseBackupService::class)->run();

        Storage::disk('local')->assertMissing('backups/db-antigo.sql.gz');
    });

    it('raises a critical alert when the dump fails', function () {
        Process::fake(['*' => Process::result(errorOutput: 'Access denied', exitCode: 2)]);

        $this->artisan('casaverde:backup-database')->assertFailed();

        $alert = OperationalAlert::where('type', DatabaseBackupService::TYPE_FAILED)->first();
        expect($alert->severity->value ?? $alert->severity)->toBe('critical')
            ->and($alert->message)->toContain('Access denied');
    });
});
