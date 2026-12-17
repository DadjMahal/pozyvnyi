<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;

/**
 * Вхід для користувачів через зовнішніх провайдерів.
 *
 * Google — повноцінний OAuth2 (ключі: GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET у backend/.env,
 * redirect URI: {APP_URL}/api/auth/google/callback).
 *
 * Дія — реальна інтеграція (Дія.ID / «Антибот») вимагає договору приєднання з Мінцифри
 * (https://ca.diia.gov.ua, https://integration.diia.gov.ua). Поки договору немає, працює
 * SANDBOX-режим: той самий потік redirect → callback → Sanctum-токен, але користувача
 * створює наш тестовий endpoint. Перемикач — AUTH_SANDBOX=true у backend/.env.
 */
class OAuthController extends Controller
{
    public function redirect(Request $r, string $provider)
    {
        abort_unless(in_array($provider, ['google', 'diia'], true), 404);

        $state = encrypt(json_encode(['p' => $provider, 't' => time(), 'n' => Str::random(12)]));

        if ($provider === 'google') {
            $cfg = config('pozyvnyi.oauth.google');
            abort_if(empty($cfg['client_id']) || empty($cfg['client_secret']), 422,
                'Google OAuth не налаштовано: додайте GOOGLE_CLIENT_ID та GOOGLE_CLIENT_SECRET у backend/.env. У Google Console додайте redirect URI: '.($cfg['redirect'] ?: rtrim(config('app.url'), '/').'/api/auth/google/callback').' (локально — http://localhost/api/auth/google/callback, бо .local Google не приймає)');

            $q = http_build_query([
                'client_id' => $cfg['client_id'],
                'redirect_uri' => $cfg['redirect'],
                'response_type' => 'code',
                'scope' => 'openid email profile',
                'state' => $state,
                'prompt' => 'select_account',
            ]);
            return redirect()->away('https://accounts.google.com/o/oauth2/v2/auth?'.$q);
        }

        // ---------- Дія ----------
        $cfg = config('pozyvnyi.oauth.diia');
        if (config('pozyvnyi.oauth.sandbox') || (empty($cfg['client_id']) && empty($cfg['client_secret']))) {
            // SANDBOX: той самий потік, але "авторизацію" проводить наш тестовий екран
            return redirect()->away(rtrim(config('pozyvnyi.frontend_url'), '/').'/oauth/sandbox?state='.urlencode($state));
        }
        // Реальний режим: потрібен договір приєднання з Мінцифри та облікові дані партнера.
        abort(422, 'Дія.ID: потрібен договір приєднання з Мінцифри (https://ca.diia.gov.ua). Після отримання DIIA_CLIENT_ID/DIIA_CLIENT_SECRET реалізується сесійний обмін у DiiaAuthService.');
    }

    public function callback(Request $r, string $provider)
    {
        $front = rtrim(config('pozyvnyi.frontend_url'), '/');
        $fail = fn (string $reason) => redirect()->away($front.'/join?oauth_error='.urlencode($provider.':'.$reason));

        if ($r->filled('error')) return $fail('скасовано користувачем');

        try {
            $state = json_decode(decrypt((string) $r->query('state')), true);
            abort_if(($state['p'] ?? null) !== $provider, 400);
            abort_if(time() - ($state['t'] ?? 0) > 600, 400, 'state expired');
        } catch (\Throwable $e) {
            return $fail('невірний state');
        }

        try {
            $user = match ($provider) {
                'google' => $this->googleUser((string) $r->query('code')),
                default => abort(404),
            };
        } catch (\Throwable $e) {
            Log::warning('oauth callback failed', ['provider' => $provider, 'e' => $e->getMessage()]);
            return $fail('обмін кодом не вдався');
        }

        abort_if($user->is_blocked, 403, 'Акаунт заблоковано');
        $token = $user->createToken('oauth-'.$provider)->plainTextToken;

        // Токен — у фрагменті (#), щоб він не потрапляв у логи сервера/проксі
        return redirect()->away($front.'/oauth/callback#token='.urlencode($token).'&provider='.$provider);
    }

    /** SANBOX Дія: створює/повертає тестового користувача і видає звичайний Sanctum-токен */
    public function diiaSandbox(Request $r)
    {
        abort_unless(config('pozyvnyi.oauth.sandbox'), 403, 'Sandbox вимкнено (AUTH_SANDBOX=false)');
        $data = $r->validate(['name' => 'nullable|string|max:40']);

        $diiaId = 'sandbox-'.substr(hash('sha256', ($data['name'] ?? 'гість').('|'.config('app.key'))), 0, 40); // стабільний на ім'я, 48 символів
        $name = ($data['name'] ?? '') ?: 'Гість Дії';
        $user = User::where('diia_id', $diiaId)->first()
            ?? User::create(['name' => $name, 'diia_id' => $diiaId, 'role' => 'donor', 'password' => Str::random(32)]);

        abort_if($user->is_blocked, 403, 'Акаунт заблоковано');
        return ['token' => $user->createToken('oauth-diia-sandbox')->plainTextToken, 'user' => $user->load('soldier')->toApi()];
    }

    private function googleUser(string $code): User
    {
        $cfg = config('pozyvnyi.oauth.google');
        $tokenRes = Http::asForm()->post('https://oauth2.googleapis.com/token', [
            'code' => $code,
            'client_id' => $cfg['client_id'],
            'client_secret' => $cfg['client_secret'],
            'redirect_uri' => $cfg['redirect'],
            'grant_type' => 'authorization_code',
        ]);
        abort_unless($tokenRes->ok(), 422, 'Google: токен не отримано');
        $access = $tokenRes->json('access_token');

        $ui = Http::withToken($access)->acceptJson()->get('https://openidconnect.googleapis.com/v1/userinfo');
        abort_unless($ui->ok(), 422, 'Google: профіль недоступний');
        $ui = $ui->json();
        abort_if(empty($ui['email']), 422, 'Google: email не передано (увімкніть scope email)');

        $user = User::where('google_id', $ui['sub'])->first();
        if (! $user && ($found = User::where('email', mb_strtolower($ui['email']))->first())) {
            $found->forceFill(['google_id' => $ui['sub']])->save();
            $user = $found;
        }
        if (! $user) {
            $user = User::create([
                'name' => $ui['name'] ?? strstr($ui['email'], '@', true),
                'email' => mb_strtolower($ui['email']),
                'google_id' => $ui['sub'],
                'role' => 'donor',
                'password' => Str::random(32), // вхід тільки через Google
            ]);
        }
        return $user;
    }
}
