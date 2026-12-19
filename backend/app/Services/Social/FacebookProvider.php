<?php

namespace App\Services\Social;

use App\Models\SocialAccount;
use Illuminate\Support\Facades\Http;

/**
 * Facebook Login (Graph API): підключаємо Facebook-сторінку (або профіль, якщо сторінок немає).
 * Ключі: FACEBOOK_APP_ID / FACEBOOK_APP_SECRET (Meta for Developers, продукт Facebook Login).
 * Потрібен use case «Manage everything on your Page» з дозволами pages_show_list + pages_read_engagement.
 */
class FacebookProvider implements SocialProvider
{
    private const GRAPH = 'https://graph.facebook.com/v21.0';

    private static function s(mixed $v): string
    {
        return is_string($v) ? $v : (is_int($v) ? (string) $v : '');
    }

    private static function n(mixed $v): int
    {
        if (is_int($v)) {
            return $v;
        }
        return is_string($v) && is_numeric($v) ? (int) $v : 0;
    }

    /** @return array<string, mixed> */
    private static function arr(mixed $v): array
    {
        if (! is_array($v)) {
            return [];
        }
        $out = [];
        foreach ($v as $k => $val) {
            if (is_string($k)) {
                $out[$k] = $val;
            }
        }
        return $out;
    }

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
        $token = self::s(Http::get(self::GRAPH.'/oauth/access_token', [
            'client_id' => config('services.facebook.app_id'),
            'client_secret' => config('services.facebook.app_secret'),
            'redirect_uri' => $redirect,
            'code' => $code,
        ])->throw()->json('access_token'));

        // довгоживучий user token (~60 днів); якщо обмін не вдався — лишаємось на короткому
        $long = self::s(Http::get(self::GRAPH.'/oauth/access_token', [
            'grant_type' => 'fb_exchange_token',
            'client_id' => config('services.facebook.app_id'),
            'client_secret' => config('services.facebook.app_secret'),
            'fb_exchange_token' => $token,
        ])->json('access_token'));
        if ($long === '') {
            $long = $token;
        }

        // сторінки, якими керує користувач; беремо найбільшу за підписниками
        $raw = Http::get(self::GRAPH.'/me/accounts', [
            'fields' => 'id,name,followers_count,fan_count,access_token',
            'limit' => 25,
            'access_token' => $long,
        ])->throw()->json('data');
        $pages = [];
        if (is_array($raw)) {
            foreach ($raw as $p) {
                if (is_array($p)) {
                    $pages[] = self::arr($p);
                }
            }
        }
        if ($pages !== []) {
            usort($pages, fn (array $a, array $b) => self::n($b['followers_count'] ?? $b['fan_count'] ?? 0) <=> self::n($a['followers_count'] ?? $a['fan_count'] ?? 0));
            $p = $pages[0];
            $pageToken = self::s($p['access_token'] ?? '');
            $name = self::s($p['name'] ?? '');
            return [
                'access_token' => $pageToken !== '' ? $pageToken : $long, 'refresh_token' => null, 'expires_in' => null,
                'external_id' => self::s($p['id'] ?? ''), 'handle' => $name !== '' ? $name : null,
                'followers' => self::n($p['followers_count'] ?? $p['fan_count'] ?? 0),
            ];
        }

        // сторінок немає — працюємо як особистий профіль
        $me = self::arr(Http::get(self::GRAPH.'/me', ['fields' => 'id,name', 'access_token' => $long])->throw()->json());
        $meName = self::s($me['name'] ?? '');
        return [
            'access_token' => $long, 'refresh_token' => null, 'expires_in' => null,
            'external_id' => self::s($me['id'] ?? ''), 'handle' => $meName !== '' ? $meName : null,
            'followers' => 0,
        ];
    }

    public function profile(SocialAccount $a): array
    {
        $p = self::arr(Http::get(self::GRAPH.'/'.$a->external_id, [
            'fields' => 'name,followers_count,fan_count', 'access_token' => $a->access_token,
        ])->throw()->json());
        $name = self::s($p['name'] ?? '');
        return ['followers' => self::n($p['followers_count'] ?? $p['fan_count'] ?? 0), 'handle' => $name !== '' ? $name : $a->handle];
    }

    /** Публікації зі сторінки/профілю (нормалізовані під SocialItem) */
    public function fetchRecent(SocialAccount $a): array
    {
        try {
            $raw = Http::get(self::GRAPH.'/'.$a->external_id.'/posts', [
                'fields' => 'id,message,permalink_url,created_time,full_picture',
                'limit' => 12, 'access_token' => $a->access_token,
            ])->throw()->json('data');
        } catch (\Throwable) {
            return []; // особистий профіль без дозволу user_posts — просто без публікацій
        }

        $out = [];
        if (is_array($raw)) {
            foreach ($raw as $p) {
                if (! is_array($p)) {
                    continue;
                }
                $p = self::arr($p);
                $created = self::s($p['created_time'] ?? '');
                $out[] = [
                    'external_id' => self::s($p['id'] ?? ''),
                    'type' => 'photo',
                    'caption' => mb_substr(self::s($p['message'] ?? ''), 0, 280),
                    'cover_url' => is_string($p['full_picture'] ?? null) ? $p['full_picture'] : null,
                    'permalink' => is_string($p['permalink_url'] ?? null) ? $p['permalink_url'] : null,
                    'embed_url' => null,
                    'metric' => 0,
                    'duration' => null,
                    'published_at' => $created !== '' ? \Carbon\Carbon::parse($created) : now(),
                ];
            }
        }
        return $out;
    }
}
