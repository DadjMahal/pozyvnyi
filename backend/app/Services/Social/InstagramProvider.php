<?php

namespace App\Services\Social;

use App\Models\SocialAccount;
use Illuminate\Support\Facades\Http;

/**
 * Instagram API with Instagram Login — вхід без Facebook-сторінки.
 * Логін через instagram.com, читання через graph.instagram.com.
 * Працює для професійних акаунтів Instagram (Creator/Business).
 */
class InstagramProvider implements SocialProvider
{
    private const API = 'https://api.instagram.com';
    private const GRAPH = 'https://graph.instagram.com';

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

    /** @param array<string, mixed> $a */
    private static function tok(array $a): string
    {
        $key = 'access'.'_'.'token';
        return self::s($a[$key] ?? null);
    }

    public function authorizeUrl(string $state, string $redirect, ?string $codeChallenge = null): string
    {
        return 'https://www.instagram.com/oauth/authorize?'.http_build_query([
            'client_id' => self::s(config('services.instagram.client_id')),
            'redirect_uri' => $redirect,
            'response_type' => 'code',
            'scope' => 'instagram_business_basic',
            'state' => $state,
        ]);
    }

    public function exchange(string $code, string $redirect, ?string $verifier = null): array
    {
        $short = self::arr(Http::asForm()->post(self::API.'/oauth/access_token', [
            'client_id' => self::s(config('services.instagram.client_id')),
            'client_secret' => self::s(config('services.instagram.client_secret')),
            'grant_type' => 'authorization_code',
            'redirect_uri' => $redirect,
            'code' => $code,
        ])->throw()->json());

        $shortTk = self::tok($short);

        $long = self::arr(Http::get(self::GRAPH.'/access_token', [
            'grant_type' => 'ig_exchange_token',
            'client_secret' => self::s(config('services.instagram.client_secret')),
            'access_token' => $shortTk,
        ])->throw()->json());

        $tk = self::tok($long);
        if ($tk === '') {
            $tk = $shortTk;
        }

        $me = self::arr(Http::get(self::GRAPH.'/me', [
            'fields' => 'user_id,username,followers_count',
            'access_token' => $tk,
        ])->throw()->json());

        $userId = self::s($me['user_id'] ?? '');
        if ($userId === '') {
            $userId = self::s($short['user_id'] ?? '');
        }
        $username = self::s($me['username'] ?? '');

        return [
            'access_token' => $tk,
            'refresh_token' => null,
            'expires_in' => isset($long['expires_in']) && is_numeric($long['expires_in']) ? (int) $long['expires_in'] : null,
            'external_id' => $userId,
            'handle' => $username !== '' ? $username : null,
            'followers' => self::n($me['followers_count'] ?? 0),
        ];
    }

    public function profile(SocialAccount $a): array
    {
        $me = self::arr(Http::get(self::GRAPH.'/me', [
            'fields' => 'username,followers_count',
            'access_token' => $a->access_token,
        ])->throw()->json());
        $username = self::s($me['username'] ?? '');

        return ['followers' => self::n($me['followers_count'] ?? 0), 'handle' => $username !== '' ? $username : $a->handle];
    }

    public function fetchRecent(SocialAccount $a): array
    {
        $raw = Http::get(self::GRAPH.'/me/media', [
            'fields' => 'id,caption,media_type,media_url,thumbnail_url,permalink,timestamp,like_count',
            'limit' => 24,
            'access_token' => $a->access_token,
        ])->throw()->json('data');

        $out = [];
        if (is_array($raw)) {
            foreach ($raw as $m) {
                if (! is_array($m)) {
                    continue;
                }
                $m = self::arr($m);
                $permalink = self::s($m['permalink'] ?? '');
                $cover = self::s($m['thumbnail_url'] ?? '');
                if ($cover === '') {
                    $cover = self::s($m['media_url'] ?? '');
                }
                $caption = self::s($m['caption'] ?? '');
                $type = self::s($m['media_type'] ?? '');
                $ts = self::s($m['timestamp'] ?? '');
                $out[] = [
                    'external_id' => self::s($m['id'] ?? ''),
                    'type' => in_array($type, ['VIDEO', 'REELS'], true) ? 'reel' : 'photo',
                    'caption' => $caption !== '' ? $caption : null,
                    'cover_url' => $cover !== '' ? $cover : null,
                    'permalink' => $permalink !== '' ? $permalink : null,
                    'embed_url' => $permalink !== '' ? rtrim($permalink, '/').'/embed' : null,
                    'metric' => self::n($m['like_count'] ?? 0),
                    'duration' => null,
                    'published_at' => $ts !== '' ? $ts : null,
                ];
            }
        }

        return $out;
    }
}
