<?php
return [
    // Instagram API with Facebook Login: працює на ключах Facebook-застосунку, якщо не задані окремі
    'instagram' => [
        'client_id' => env('INSTAGRAM_CLIENT_ID') ?: env('FACEBOOK_APP_ID'),
        'client_secret' => env('INSTAGRAM_CLIENT_SECRET') ?: env('FACEBOOK_APP_SECRET'),
        'config_id' => env('INSTAGRAM_CONFIG_ID'),
    ],
    'tiktok' => ['client_key' => env('TIKTOK_CLIENT_KEY'), 'client_secret' => env('TIKTOK_CLIENT_SECRET')],
    'x' => ['client_id' => env('X_CLIENT_ID'), 'client_secret' => env('X_CLIENT_SECRET')],
    'facebook' => ['app_id' => env('FACEBOOK_APP_ID'), 'app_secret' => env('FACEBOOK_APP_SECRET')],
];
