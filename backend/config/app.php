<?php
return [
    'name' => env('APP_NAME', 'Pozyvnyi'),
    'env' => env('APP_ENV', 'production'),
    'debug' => (bool) env('APP_DEBUG', false),
    'url' => env('APP_URL', 'http://localhost'),
    'timezone' => env('APP_TIMEZONE', 'Europe/Kyiv'),
    'locale' => env('APP_LOCALE', 'uk'),
    'fallback_locale' => 'en',
    'faker_locale' => 'uk_UA',
    'key' => env('APP_KEY'),
    'sha' => env('APP_SHA', 'dev'),
    'cipher' => 'AES-256-CBC',
    'previous_keys' => [],
    'maintenance' => ['driver' => 'file'],
];
