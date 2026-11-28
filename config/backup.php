<?php

return [
    // Conexão a ser copiada (padrão: a do sistema).
    'connection' => env('BACKUP_DB_CONNECTION', env('DB_CONNECTION', 'mysql')),

    // Cópias locais em storage/app/private/backups, apagadas depois de keep_days.
    'local_disk' => 'local',
    'path' => 'backups',
    'keep_days' => (int) env('BACKUP_KEEP_DAYS', 14),

    // Disco (config/filesystems.php) fora do servidor para onde cada cópia também é enviada.
    // Sem ele o backup não protege contra perda do servidor: um alerta avisa enquanto faltar.
    'remote_disk' => env('BACKUP_REMOTE_DISK'),
    'remote_keep_days' => (int) env('BACKUP_REMOTE_KEEP_DAYS', 30),
];
