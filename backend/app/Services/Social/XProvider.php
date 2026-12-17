<?php
namespace App\Services\Social;

use App\Models\SocialAccount;
use Illuminate\Support\Facades\Http;

/**
 * X API v2, OAuth 2.0 + PKCE. Увага: X тарифікує кожне читання —
 * синхронізуємо рідко (раз на 6 год) і лише 10 останніх постів.
 */
class XProvider implements SocialProvider
{
    public function authorizeUrl(string $state, string $redirect, ?string $codeChallenge = null): string
    {
        return 'https://twitter.com/i/oauth2/authorize?'.http_build_query([
            'response_type' => 'code',
            'client_id' => config('services.x.client_id'),
            'redirect_uri' => $redirect,
            'scope' => 'tweet.read users.read offline.access',
            'state' => $state,
            'code_challenge' => $codeChallenge,
            'code_challenge_method' => 'S256',
        ]);
    }

    public function exchange(string $code, string $redirect, ?string $verifier = null): array
    {
        $t = Http::asForm()->withBasicAuth(config('services.x.client_id'), (string) config('services.x.client_secret'))
            ->post('https://api.twitter.com/2/oauth2/token', [
                'code' => $code, 'grant_type' => 'authorization_code', 'redirect_uri' => $redirect, 'code_verifier' => $verifier,
            ])->throw()->json();
        $me = Http::withToken($t['access_token'])->get('https://api.twitter.com/2/users/me', ['user.fields' => 'public_metrics,username'])->throw()->json('data');
        return [
            'access_token' => $t['access_token'], 'refresh_token' => $t['refresh_token'] ?? null, 'expires_in' => $t['expires_in'] ?? null,
            'external_id' => (string) $me['id'], 'handle' => $me['username'] ?? null,
            'followers' => (int) ($me['public_metrics']['followers_count'] ?? 0),
        ];
    }

    public function profile(SocialAccount $a): array
    {
        $me = Http::withToken($a->access_token)->get('https://api.twitter.com/2/users/me', ['user.fields' => 'public_metrics,username'])->throw()->json('data');
        return ['followers' => (int) ($me['public_metrics']['followers_count'] ?? 0), 'handle' => $me['username'] ?? $a->handle];
    }

    public function fetchRecent(SocialAccount $a): array
    {
        $tweets = Http::withToken($a->access_token)->get("https://api.twitter.com/2/users/{$a->external_id}/tweets", [
            'max_results' => 10, 'tweet.fields' => 'created_at,public_metrics', 'exclude' => 'retweets,replies',
        ])->throw()->json('data') ?? [];
        return array_map(fn ($t) => [
            'external_id' => (string) $t['id'],
            'type' => 'tweet',
            'caption' => $t['text'] ?? '',
            'cover_url' => null,
            'permalink' => "https://x.com/{$a->handle}/status/{$t['id']}",
            'embed_url' => null,
            'metric' => (int) ($t['public_metrics']['like_count'] ?? 0),
            'duration' => null,
            'published_at' => $t['created_at'] ?? null,
        ], $tweets);
    }
}
