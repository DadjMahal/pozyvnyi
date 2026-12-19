<?php
namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Follow;
use App\Models\Post;
use App\Models\PostRepost;
use App\Models\Soldier;
use App\Models\SocialItem;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;

/** Стрічка: «Стрічка» (за ким стежу + їхні репости), «Для вас» (популярне за 14 днів). Курсор — час. */
class FeedController extends Controller
{
    private const PAGE = 20;

    public function index(Request $r)
    {
        $uid = $r->user()->id;
        $before = $r->filled('before') ? Carbon::parse($r->query('before')) : now()->addMinute();
        return $r->query('tab') === 'discover'
            ? $this->discover($uid, $before)
            : $this->following($uid, $before);
    }

    private function followedIds(int $uid)
    {
        return Follow::where('user_id', $uid)
            ->whereHas('soldier', fn ($q) => $q->whereNotIn('status', ['rejected', 'blocked']))
            ->pluck('soldier_id');
    }

    private function following(int $uid, Carbon $before): array
    {
        $ids = $this->followedIds($uid);
        $userIds = Soldier::whereIn('id', $ids)->pluck('user_id');

        $posts = Post::whereIn('soldier_id', $ids)->where('created_at', '<', $before)
            ->with('soldier:id,slug,callsign,avatar_path')->latest('created_at')->limit(self::PAGE)->get();
        $reposts = PostRepost::whereIn('user_id', $userIds)->where('created_at', '<', $before)
            ->with(['post.soldier:id,slug,callsign,avatar_path', 'user.soldier:id,slug,callsign,avatar_path'])
            ->latest('created_at')->limit(self::PAGE)->get()->filter(fn ($rp) => $rp->post !== null)->values();
        $social = SocialItem::whereIn('soldier_id', $ids)->where('is_hidden', false)
            ->whereNotNull('published_at')->where('published_at', '<', $before)
            ->with('soldier:id,slug,callsign,avatar_path')->latest('published_at')->limit(self::PAGE)->get();

        $api = Post::apiBatch($posts->concat($reposts->map->post)->unique('id')->values(), $uid);

        $items = collect();
        foreach ($posts as $p) {
            $items->push(['kind' => 'post', 'at' => $p->created_at->toIso8601String(), 'soldier' => self::who($p->soldier), 'post' => $api[$p->id]]);
        }
        foreach ($reposts as $rp) {
            $items->push([
                'kind' => 'post', 'at' => $rp->created_at->toIso8601String(),
                'soldier' => self::who($rp->post->soldier), 'repostedBy' => self::who($rp->user?->soldier),
                'post' => $api[$rp->post->id],
            ]);
        }
        foreach ($social as $i) {
            $items->push(['kind' => 'social', 'at' => $i->published_at->toIso8601String(), 'soldier' => self::who($i->soldier), 'item' => $i->toApi()]);
        }
        $items = $items->sortByDesc('at')->take(self::PAGE)->values();

        return [
            'items' => $items,
            'hasMore' => $posts->count() + $social->count() >= 2 * self::PAGE,
            'next' => $items->last()['at'] ?? null,
        ];
    }

    /** Популярне за 14 днів від військових, за якими ще не стежу */
    private function discover(int $uid, Carbon $before): array
    {
        $ids = $this->followedIds($uid);
        $posts = Post::whereNotIn('soldier_id', $ids)
            ->where('created_at', '<', $before)->where('created_at', '>=', now()->subDays(14))
            ->whereHas('soldier', fn ($q) => $q->whereNotIn('status', ['rejected', 'blocked']))
            ->with('soldier:id,slug,callsign,avatar_path')
            ->orderByDesc('likes_count')->orderByDesc('created_at')->limit(self::PAGE)->get();
        $api = Post::apiBatch($posts, $uid);
        return [
            'items' => $posts->map(fn (Post $p) => [
                'kind' => 'post', 'at' => $p->created_at->toIso8601String(),
                'soldier' => self::who($p->soldier), 'post' => $api[$p->id],
            ])->values(),
            'hasMore' => false,
            'next' => null,
        ];
    }

    public static function who(?Soldier $s): array
    {
        return [
            'slug' => $s?->slug,
            'callsign' => $s?->callsign ?? '',
            'avatarUrl' => $s?->avatar_path ? Storage::disk('public')->url($s->avatar_path) : null,
        ];
    }
}
