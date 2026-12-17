<?php

namespace App\Services\Social;

use App\Models\SocialAccount;
use Illuminate\Support\Facades\Http;

/**
 * Facebook Login (Graph API) для сторінок/профілів військового.
 * Ключі: FACEBOOK_APP_ID / FACEBOOK_APP_SECRET (Meta for Developers, продукт Facebook Login).
 */
class FacebookProvider implements SocialProvider
{
    private const GRAPH = 'https://graph.facebook.com/v21.0';

    public function authorizeUrl(string $state, string $redirect, ?string $codeChallenge = null): string
    {
        return 'https://www.facebook.com/v21.0/dialog/oauth?'.http_build_query([
            'client_id' => config('services.facebook.app_id'),
            'redirect_uri' => $redirect,
            'state' => $state,
            'scope' => 'public_profile,pages_show_list,pages_read_engagement',
        ]);
    }

    public function exchange(string $code, string $redirect, ?string $verifier = null): array
    {
        $token = Http::get(self::GRAPH.'/oauth/access_token', [
            'client_id' => config('services.facebook.app_id'),
            'client_secret' => config('services.facebook.app_secret'),
            'redirect_uri' => $redirect,
            'code' => $code,
        ])->throw()->json('access_token');

        $me = Http::get(self::GRAPH.'/me', [
            'fields' => 'id,name,fan_count,followers_count',
            'access_token' => $token,
        ])->throw()->json();

        return [
            'access_token' => $token, 'refresh_token' => null, 'expires_in' => null,
            'external_id' => (string) ($me['id'] ?? ''), 'handle' => $me['name'] ?? null,
            'followers' => (int) ($me['followers_count'] ?? $me['fan_count'] ?? 0),
        ];
    }

    public function profile(SocialAccount $a): array
    {
        $me = Http::get(self::GRAPH.'/me', [
            'fields' => 'name,fan_count,followers_count', 'access_token' => $a->access_token,
        ])->throw()->json();
        return ['followers' => (int) ($me['followers_count'] ?? $me['fan_count'] ?? 0), 'handle' => $me['name'] ?? null];
    }

    /** Публікації зі сторінки/профілю (нормалізовані під SocialItem) */
    public function fetchRecent(SocialAccount $a): array
    {
        $posts = Http::get(self::GRAPH.'/me/posts', [
            'fields' => 'id,message,permalink_url,created_time,full_picture',
            'limit' => 12, 'access_token' => $a->access_token,
        ])->throw()->json('data', []) ?? [];

        return collect($posts)->map(fn ($p) => [
            'external_id' => (string) $p['id'],
            'type' => 'photo',
            'caption' => mb_substr((string) ($p['message'] ?? ''), 0, 280),
            'cover_url' => $p['full_picture'] ?? null,
            'permalink' => $p['permalink_url'] ?? null,
            'embed_url' => null,
            'metric' => 0,
            'duration' => null,
            'published_at' => isset($p['created_time']) ? \Carbon\Carbon::parse($p['created_time']) : now(),
        ])->all();
    }
}
