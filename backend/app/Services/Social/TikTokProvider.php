<?php
namespace App\Services\Social;

use App\Models\SocialAccount;
use Illuminate\Support\Facades\Http;

/** TikTok Login Kit + Display API (user.info.basic, user.info.stats, video.list) */
class TikTokProvider implements SocialProvider
{
    public function authorizeUrl(string $state, string $redirect, ?string $codeChallenge = null): string
    {
        return 'https://www.tiktok.com/v2/auth/authorize/?'.http_build_query([
            'client_key' => config('services.tiktok.client_key'),
            'scope' => 'user.info.basic,user.info.stats,video.list',
            'response_type' => 'code',
            'redirect_uri' => $redirect,
            'state' => $state,
        ]);
    }

    public function exchange(string $code, string $redirect, ?string $verifier = null): array
    {
        $t = Http::asForm()->post('https://open.tiktokapis.com/v2/oauth/token/', [
            'client_key' => config('services.tiktok.client_key'),
            'client_secret' => config('services.tiktok.client_secret'),
            'code' => $code, 'grant_type' => 'authorization_code', 'redirect_uri' => $redirect,
        ])->throw()->json();
        $acc = new SocialAccount(['access_token' => $t['access_token']]);
        $p = $this->profile($acc);
        return [
            'access_token' => $t['access_token'], 'refresh_token' => $t['refresh_token'] ?? null, 'expires_in' => $t['expires_in'] ?? null,
            'external_id' => (string) ($t['open_id'] ?? ''), 'handle' => $p['handle'], 'followers' => $p['followers'],
        ];
    }

    public function profile(SocialAccount $a): array
    {
        $u = Http::withToken($a->access_token)
            ->get('https://open.tiktokapis.com/v2/user/info/', ['fields' => 'open_id,display_name,follower_count'])
            ->throw()->json('data.user') ?? [];
        return ['followers' => (int) ($u['follower_count'] ?? 0), 'handle' => $u['display_name'] ?? $a->handle];
    }

    public function fetchRecent(SocialAccount $a): array
    {
        $videos = Http::withToken($a->access_token)
            ->post('https://open.tiktokapis.com/v2/video/list/?fields=id,title,video_description,duration,cover_image_url,embed_link,share_url,view_count,create_time', ['max_count' => 20])
            ->throw()->json('data.videos') ?? [];
        return array_map(fn ($v) => [
            'external_id' => (string) $v['id'],
            'type' => 'reel',
            'caption' => $v['title'] ?? ($v['video_description'] ?? null),
            'cover_url' => $v['cover_image_url'] ?? null,
            'permalink' => $v['share_url'] ?? null,
            'embed_url' => $v['embed_link'] ?? null,
            'metric' => (int) ($v['view_count'] ?? 0),
            'duration' => isset($v['duration']) ? (int) $v['duration'] : null,
            'published_at' => isset($v['create_time']) ? date('c', (int) $v['create_time']) : null,
        ], $videos);
    }
}
