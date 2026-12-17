<?php
return [
    'default' => env('FILESYSTEM_DISK', 'local'),
    'disks' => [
        // Документи верифікації — закрите сховище, віддаються лише через адмінський API
        'local' => ['driver' => 'local', 'root' => storage_path('app/private'), 'serve' => false, 'throw' => false],
        // Фото/відео постів і звітів — публічні після перевірки
        'public' => ['driver' => 'local', 'root' => storage_path('app/public'), 'url' => env('APP_URL').'/storage', 'visibility' => 'public', 'throw' => false],
    ],
    'links' => [public_path('storage') => storage_path('app/public')],
];
