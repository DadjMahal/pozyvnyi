<?php

namespace App\Services\Social;

use App\Models\SocialAccount;
use Illuminate\Support\Facades\Http;
use RuntimeException;

/**
 * Instagram (професійний акаунт Creator/Business).
 * Два режими, обираються автоматично:
 *  1) API setup with Unified Login — якщо заданий INSTAGRAM_CONFIG_ID
 *     (INSTAGRAM_CLIENT_ID = Meta app ID застосунку з use case Instagram).
 *  2) API setup with Facebook Login — якщо config_id порожній
 *     (потрібна Facebook-сторінка, привʼязана до IG-акаунта).
 */
class InstagramProvider implements SocialProvider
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

    /** @return list<array<string, mixed>> */
    private static function list(mixed $v): array
    {
        $out = [];
        if (is_array($v)) {
            foreach ($v as $item) {
                if (is_array($item)) {
                    $out[] = self::arr($item);
                }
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

    private function unified(): bool
    {
        return self::s(config('services.instagram.config_id')) !== '';
    }

    public function authorizeUrl(string $state, string $redirect, ?string $codeChallenge = null): string
    {
        if ($this->unified()) {
            return 'https://www.facebook.com/v21.0/dialog/oauth?'.http_build_query([
                'client_id' => self::s(config('services.instagram.client_id')),
                'config_id' => self::s(config('services.instagram.config_id')),
                'redirect_uri' => $redirect,
                'response_type' => 'code',
                'state' => $state,
            ]);
        }

        return 'https://www.facebook.com/v21.0/dialog/oauth?'.http_build_query([
            'client_id' => self::s(config('services.instagram.client_id')),
            'redirect_uri' => $redirect,
            'response_type' => 'code',
            'scope' => 'public_profile,pages_show_list,pages_read_engagement,instagram_basic',
            'state' => $state,
        ]);
    }

    public function exchange(string $code, string $redirect, ?string $verifier = null): array
    {
        $exchanged = self::arr(Http::get(self::GRAPH.'/oauth/access_token', [
            'client_id' => self::s(config('services.instagram.client_id')),
            'client_secret' => self::s(config('services.instagram.client_secret')),
            'redirect_uri' => $redirect,
            'code' => $code,
        ])->throw()->json());

        $tk = self::tok($exchanged);
        if ($tk === '') {
            throw new RuntimeException('Instagram: не вдалось отримати access token (перевірте ключі застосунку і redirect URL).');
        }

        $long = self::arr(Http::get(self::GRAPH.'/oauth/access_token', [
            'grant_type' => 'fb_exchange_token',
            'client_id' => self::s(config('services.instagram.client_id')),
            'client_secret' => self::s(config('services.instagram.client_secret')),
            'fb_exchange_token' => $tk,
        ])->json());
        $longTk = self::tok($long);
        if ($longTk !== '') {
            $tk = $longTk;
        }

        $id = '';
        $username = '';

        if ($this->unified()) {
            $accounts = self::list(Http::get(self::GRAPH.'/me/assigned_instagram_accounts', [
                'fields' => 'id,username',
                'access_token' => $tk,
            ])->throw()->json('data'));
            $ig = $accounts[0] ?? null;
            if ($ig === null) {
                throw new RuntimeException('Жоден Instagram-акаунт не був наданий застосунку (потрібен професійний акаунт Creator/Business у бізнес-портфелі).');
            }
            $id = self::s($ig['id'] ?? '');
            $username = self::s($ig['username'] ?? '');
        } else {
            $pages = self::list(Http::get(self::GRAPH.'/me/accounts', [
                'fields' => 'id,name,instagram_business_account{id,username}',
                'limit' => 25,
                'access_token' => $tk,
            ])->throw()->json('data'));
            foreach ($pages as $page) {
                $acc = self::arr($page['instagram_business_account'] ?? null);
                if (self::s($acc['id'] ?? '') !== '') {
                    $id = self::s($acc['id']);
                    $username = self::s($acc['username'] ?? '');
                    break;
                }
            }
            if ($id === '') {
                throw new RuntimeException('До жодної вашої Facebook-сторінки не привʼязано Instagram-акаунт (потрібен професійний акаунт Creator/Business, привʼязаний до сторінки).');
            }
        }

        $full = self::arr(Http::get(self::GRAPH.'/'.$id, [
            'fields' => 'username,followers_count',
            'access_token' => $tk,
        ])->json());
        if (self::s($full['username'] ?? '') !== '') {
            $username = self::s($full['username']);
        }
        $followers = self::n($full['followers_count'] ?? 0);

        return [
            'access_token' => $tk,
            'refresh_token' => null,
            'expires_in' => null,
            'external_id' => $id,
            'handle' => $username !== '' ? $username : null,
            'followers' => $followers,
        ];
    }

    public function profile(SocialAccount $a): array
    {
        $me = self::arr(Http::get(self::GRAPH.'/'.$a->external_id, [
            'fields' => 'username,followers_count',
            'access_token' => $a->access_token,
        ])->throw()->json());
        $username = self::s($me['username'] ?? '');

        return ['followers' => self::n($me['followers_count'] ?? 0), 'handle' => $username !== '' ? $username : $a->handle];
    }

    public function fetchRecent(SocialAccount $a): array
    {
        $raw = self::list(Http::get(self::GRAPH.'/'.$a->external_id.'/media', [
            'fields' => 'id,caption,media_type,media_url,thumbnail_url,permalink,timestamp,like_count',
            'limit' => 24,
            'access_token' => $a->access_token,
        ])->throw()->json('data'));

        $out = [];
        foreach ($raw as $m) {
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

        return $out;
    }
}
