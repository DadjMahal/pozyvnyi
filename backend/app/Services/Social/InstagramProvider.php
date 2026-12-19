<?php
namespace App\Services\Social;

use App\Models\SocialAccount;
use Illuminate\Support\Facades\Http;
use RuntimeException;

/**
 * Instagram API with Facebook Login (той варіант, що доступний новим застосункам Meta:
 * API setup with Facebook login). Логін через Facebook, далі знаходимо Instagram-акаунт,
 * привʼязаний до Facebook-сторінки, якою керує користувач.
 * Ключі — ті самі, що для Facebook: FACEBOOK_APP_ID / FACEBOOK_APP_SECRET
 * (можна перевизначити INSTAGRAM_CLIENT_ID / INSTAGRAM_CLIENT_SECRET).
 * Потрібні дозволи: instagram_basic + pages_show_list + pages_read_engagement.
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

    private function appId(): string
    {
        return self::s(config('services.instagram.client_id'));
    }

    private function secret(): string
    {
        return self::s(config('services.instagram.client_secret'));
    }

    public function authorizeUrl(string $state, string $redirect, ?string $codeChallenge = null): string
    {
        return 'https://www.facebook.com/v21.0/dialog/oauth?'.http_build_query([
            'client_id' => $this->appId(),
            'redirect_uri' => $redirect,
            'state' => $state,
            'scope' => 'public_profile,pages_show_list,pages_read_engagement,instagram_basic',
        ]);
    }

    public function exchange(string $code, string $redirect, ?string $verifier = null): array
    {
        $token = self::s(Http::get(self::GRAPH.'/oauth/access_token', [
            'client_id' => $this->appId(),
            'client_secret' => $this->secret(),
            'redirect_uri' => $redirect,
            'code' => $code,
        ])->throw()->json('access_token'));

        $long = self::s(Http::get(self::GRAPH.'/oauth/access_token', [
            'grant_type' => 'fb_exchange_token',
            'client_id' => $this->appId(),
            'client_secret' => $this->secret(),
            'fb_exchange_token' => $token,
        ])->json('access_token'));
        if ($long === '') {
            $long = $token;
        }

        $raw = Http::get(self::GRAPH.'/me/accounts', [
            'fields' => 'id,name,instagram_business_account{id,username,followers_count}',
            'limit' => 25,
            'access_token' => $long,
        ])->throw()->json('data');

        $ig = null;
        if (is_array($raw)) {
            foreach ($raw as $p) {
                if (! is_array($p)) {
                    continue;
                }
                $page = self::arr($p);
                $acc = self::arr($page['instagram_business_account'] ?? null);
                if (self::s($acc['id'] ?? '') !== '') {
                    $ig = $acc;
                    break;
                }
            }
        }
        if ($ig === null) {
            throw new RuntimeException('До жодної вашої Facebook-сторінки не привʼязано Instagram-акаунт (потрібен професійний акаунт Creator/Business).');
        }

        $username = self::s($ig['username'] ?? '');
        return [
            'access_token' => $long, 'refresh_token' => null, 'expires_in' => null,
            'external_id' => self::s($ig['id'] ?? ''), 'handle' => $username !== '' ? $username : null,
            'followers' => self::n($ig['followers_count'] ?? 0),
        ];
    }

    public function profile(SocialAccount $a): array
    {
        $ig = self::arr(Http::get(self::GRAPH.'/'.$a->external_id, [
            'fields' => 'username,followers_count', 'access_token' => $a->access_token,
        ])->throw()->json());
        $username = self::s($ig['username'] ?? '');
        return ['followers' => self::n($ig['followers_count'] ?? 0), 'handle' => $username !== '' ? $username : $a->handle];
    }

    public function fetchRecent(SocialAccount $a): array
    {
        $raw = Http::get(self::GRAPH.'/'.$a->external_id.'/media', [
            'fields' => 'id,caption,media_type,media_url,thumbnail_url,permalink,timestamp,like_count',
            'limit' => 24, 'access_token' => $a->access_token,
        ])->throw()->json('data');

        $out = [];
        if (is_array($raw)) {
            foreach ($raw as $m) {
                if (! is_array($m)) {
                    continue;
                }
                $m = self::arr($m);
                $permalink = self::s($m['permalink'] ?? '');
                $cover = self::s($m['thumbnail_url'] ?? '') ?: self::s($m['media_url'] ?? '');
                $caption = self::s($m['caption'] ?? '');
                $ts = self::s($m['timestamp'] ?? '');
                $out[] = [
                    'external_id' => self::s($m['id'] ?? ''),
                    'type' => in_array(self::s($m['media_type'] ?? ''), ['VIDEO', 'REELS'], true) ? 'reel' : 'photo',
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
