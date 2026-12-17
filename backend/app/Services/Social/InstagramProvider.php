<?php
namespace App\Services\Social;

use App\Models\SocialAccount;
use Illuminate\Support\Facades\Http;

/** Instagram API with Instagram Login (професійний акаунт: Creator/Business). */
class InstagramProvider implements SocialProvider
{
    public function authorizeUrl(string $state, string $redirect, ?string $codeChallenge = null): string
    {
        return 'https://www.instagram.com/oauth/authorize?'.http_build_query([
            'client_id' => config('services.instagram.client_id'),
            'redirect_uri' => $redirect,
            'response_type' => 'code',
            'scope' => 'instagram_business_basic',
            'state' => $state,
        ]);
    }

    public function exchange(string $code, string $redirect, ?string $verifier = null): array
    {
        $short = Http::asForm()->post('https://api.instagram.com/oauth/access_token', [
            'client_id' => config('services.instagram.client_id'),
            'client_secret' => config('services.instagram.client_secret'),
            'grant_type' => 'authorization_code',
            'redirect_uri' => $redirect,
            'code' => $code,
        ])->throw()->json();
        $long = Http::get('https://graph.instagram.com/access_token', [
            'grant_type' => 'ig_exchange_token',
            'client_secret' => config('services.instagram.client_secret'),
            'access_token' => $short['access_token'],
        ])->throw()->json();
        $me = Http::get('https://graph.instagram.com/me', [
            'fields' => 'user_id,username,followers_count', 'access_token' => $long['access_token'],
        ])->throw()->json();
        return [
            'access_token' => $long['access_token'], 'refresh_token' => null, 'expires_in' => $long['expires_in'] ?? null,
            'external_id' => (string) ($me['user_id'] ?? $short['user_id']), 'handle' => $me['username'] ?? null,
            'followers' => (int) ($me['followers_count'] ?? 0),
        ];
    }

    public function profile(SocialAccount $a): array
    {
        $me = Http::get('https://graph.instagram.com/me', ['fields' => 'username,followers_count', 'access_token' => $a->access_token])->throw()->json();
        return ['followers' => (int) ($me['followers_count'] ?? 0), 'handle' => $me['username'] ?? $a->handle];
    }

    public function fetchRecent(SocialAccount $a): array
    {
        $data = Http::get('https://graph.instagram.com/me/media', [
            'fields' => 'id,caption,media_type,media_url,thumbnail_url,permalink,timestamp,like_count',
            'limit' => 24, 'access_token' => $a->access_token,
        ])->throw()->json('data') ?? [];
        return array_map(fn ($m) => [
            'external_id' => (string) $m['id'],
            'type' => in_array($m['media_type'] ?? '', ['VIDEO', 'REELS'], true) ? 'reel' : 'photo',
            'caption' => $m['caption'] ?? null,
            'cover_url' => $m['thumbnail_url'] ?? ($m['media_url'] ?? null),
            'permalink' => $m['permalink'] ?? null,
            'embed_url' => isset($m['permalink']) ? rtrim($m['permalink'], '/').'/embed' : null,
            'metric' => (int) ($m['like_count'] ?? 0),
            'duration' => null,
            'published_at' => $m['timestamp'] ?? null,
        ], $data);
    }
}
