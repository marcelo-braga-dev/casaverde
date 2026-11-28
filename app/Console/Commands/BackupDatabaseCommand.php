<?php

namespace App\Console\Commands;

use App\Services\Backup\DatabaseBackupService;
use Illuminate\Console\Command;
use Throwable;

class BackupDatabaseCommand extends Command
{
    protected $signature = 'casaverde:backup-database';

    protected $description = 'Faz a cópia compactada do banco de dados (local e, se configurado, em disco externo)';

    public function handle(DatabaseBackupService $service): int
    {
        try {
            $path = $service->run();
        } catch (Throwable $e) {
            $this->error('Backup falhou: '.$e->getMessage());

            return self::FAILURE;
        }

        $this->info("Backup salvo em storage/app/private/{$path}.");

        return self::SUCCESS;
    }
}
