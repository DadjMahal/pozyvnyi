<?php
return [
    'frontend_url' => env('FRONTEND_URL', 'http://localhost:3000'),
    'admin_url' => env('ADMIN_URL', 'http://localhost:3001'),

    // Слаги, які не можна зайняти (вони — маршрути фронтенду)
    'reserved_slugs' => ['d', 'feed', 'qr', 'join', 'verify', 'cabinet', 'trust', 'api', 'admin', 'login', 'logout', 'go', 'about', 'help', 'privacy', 'terms', 'odminka-rozminka', 'onboard', 'oauth', 'og', 'overlay', 'streamkit', 'up'],

    'intent' => [
        'ttl_minutes' => (int) env('INTENT_TTL_MINUTES', 45),
        // "Кодові копійки": ₴150 -> ₴150.37, щоб розпізнати платіж навіть без коментаря
        'kopeck_tagging' => (bool) env('INTENT_KOPECK_TAGGING', true),
        'match_window_before' => 45, // хвилин: наміри, створені не раніше ніж за 45 хв до платежу
        'match_window_after' => 2,
        'min_amount' => 1000, // копійок
    ],

    'mono' => [
        'api' => env('MONO_API_URL', 'https://api.monobank.ua'),
        'send' => env('MONO_SEND_URL', 'https://send.monobank.ua'),
        'jar_amount_param' => env('MONO_JAR_AMOUNT_PARAM', 'amount'),
        'jar_comment_param' => env('MONO_JAR_COMMENT_PARAM', 't'),
        'webhook_base' => env('MONO_WEBHOOK_BASE', env('APP_URL')),
        'verify_signature' => (bool) env('MONO_VERIFY_SIGNATURE', false),
        'webhook_pubkey' => env('MONO_WEBHOOK_PUBKEY'),
        'public_poll' => (bool) env('MONO_PUBLIC_POLL', false),
    ],

    // OAuth для входу користувачів. Дія (Дія.ID) потребує договору з Мінцифри —
    // до того часу працює SANDBOX (AUTH_SANDBOX=true): той самий потік, тестовий користувач.
    'oauth' => [
        'sandbox' => (bool) env('AUTH_SANDBOX', true),
        'google' => [
            'client_id' => env('GOOGLE_CLIENT_ID'),
            'client_secret' => env('GOOGLE_CLIENT_SECRET'),
            'redirect' => env('GOOGLE_REDIRECT_URI', rtrim(env('APP_URL', 'http://localhost:8000'), '/').'/api/auth/google/callback'),
        ],
        'diia' => [
            'client_id' => env('DIIA_CLIENT_ID'),
            'client_secret' => env('DIIA_CLIENT_SECRET'),
            'branch_id' => env('DIIA_BRANCH_ID'),
            'offer_id' => env('DIIA_OFFER_ID'),
        ],
    ],

    'verification' => ['purge_after_days' => 30],
    'trust' => ['report_deadline_days' => 14],

    'design' => [
        'themes' => ['olive', 'night', 'desert', 'navy', 'ash', 'snow', 'woodland', 'steel'],
        'bgs' => ['plain', 'grid', 'topo', 'waves', 'camo', 'multicam', 'pixel', 'stripes', 'hex', 'sonar', 'radar', 'tac', 'chevron', 'glow'],
        'fonts' => ['modern', 'stencil', 'tech', 'serif', 'field'],
        'shapes' => ['square', 'round', 'chamfer'],
        'blocks' => ['trust', 'fun', 'goals', 'supporters', 'reports', 'socials', 'feed', 'links', 'stream', 'ig', 'x'],
    ],
];
