<?php

namespace App\Services\Social;

use App\Models\SocialAccount;
use Illuminate\Support\Facades\Http;

/**
 * Facebook Login (Graph API) — особистий профіль користувача.
 * Ключі: FACEBOOK_APP_ID / FACEBOOK_APP_SECRET — застосунок Meta з use case
 * «Authenticate and request data from users with Facebook Login» і дозволом user_posts.
 * Тягне пости з таймлайну користувача (/me/posts); підписників API для профілю не віддає.
 */
class FacebookProvider implements SocialProvider
{
    private const GRAPH = 'https://graph.facebook.com/v21.0';

    private static function s(mixed $v): string
    {
        return is_string($v) ? $v : (is_int($v) ? (string) $v : '');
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
            'scope' => 'public_profile,user_posts',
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

        $me = self::arr(Http::get(self::GRAPH.'/me', ['fields' => 'id,name', 'access_token' => $long])->throw()->json());
        $name = self::s($me['name'] ?? '');
        return [
            'access_token' => $long, 'refresh_token' => null, 'expires_in' => null,
            'external_id' => self::s($me['id'] ?? ''), 'handle' => $name !== '' ? $name : null,
            'followers' => 0,
        ];
    }

    public function profile(SocialAccount $a): array
    {
        $me = self::arr(Http::get(self::GRAPH.'/me', ['fields' => 'name', 'access_token' => $a->access_token])->throw()->json());
        $name = self::s($me['name'] ?? '');
        return ['followers' => 0, 'handle' => $name !== '' ? $name : $a->handle];
    }


    /** Перше зображення з вкладень поста (альбом/галерея/одне фото). */
    private static function attachmentImage(mixed $data): ?string
    {
        if (! is_array($data)) {
            return null;
        }
        $first = null;
        foreach ($data as $v) {
            if (is_array($v)) {
                $first = self::arr($v);
                break;
            }
        }
        if ($first === null) {
            return null;
        }
        $subs = $first['subattachments'] ?? null;
        if (is_array($subs)) {
            foreach ($subs as $sv) {
                if (is_array($sv)) {
                    $img = self::imageOf(self::arr($sv));
                    if ($img !== null) {
                        return $img;
                    }
                    break;
                }
            }
        }
        return self::imageOf($first);
    }

    /** @param array<string, mixed> $node */
    private static function imageOf(array $node): ?string
    {
        $media = self::arr($node['media'] ?? null);
        $image = self::arr($media['image'] ?? null);
        $src = self::s($image['src'] ?? '');
        return $src !== '' ? $src : null;
    }

    /** Публікації з особистого таймлайну (нормалізовані під SocialItem) */
    public function fetchRecent(SocialAccount $a): array
    {
        try {
            $raw = Http::get(self::GRAPH.'/me/posts', [
                'fields' => 'id,message,permalink_url,created_time,full_picture,attachments{media,subattachments,url,type}',
                'limit' => 12, 'access_token' => $a->access_token,
            ])->throw()->json('data');
        } catch (\Throwable) {
            return []; // немає дозволу user_posts або стрічка недоступна — просто без публікацій
        }

        $out = [];
        if (is_array($raw)) {
            foreach ($raw as $p) {
                if (! is_array($p)) {
                    continue;
                }
                $p = self::arr($p);
                $created = self::s($p['created_time'] ?? '');
                $caption = mb_substr(self::s($p['message'] ?? ''), 0, 280);
                $cover = is_string($p['full_picture'] ?? null) ? $p['full_picture'] : null;
                if ($cover === null) {
                    // галереї/альбоми: фото лежать у attachments (subattachments — кілька фото в одному пості)
                    $atts = $p['attachments'] ?? null;
                    $attData = is_array($atts) ? ($atts['data'] ?? null) : null;
                    $cover = self::attachmentImage($attData);
                }
                // порожні пости (без тексту і без зображення) не імпортуємо
                if ($caption === '' && $cover === null) {
                    continue;
                }
                $out[] = [
                    'external_id' => self::s($p['id'] ?? ''),
                    'type' => 'photo',
                    'caption' => $caption !== '' ? $caption : null,
                    'cover_url' => $cover,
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
