<?php

return [
    'backup' => [
        'enabled' => env('PLLD_BACKUP_ENABLED', false),
        'directory' => env('PLLD_BACKUP_DIRECTORY'),
        'binary' => env('PLLD_MYSQLDUMP', 'mysqldump'),
    ],
];
