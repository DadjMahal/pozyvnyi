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
        if ($r->query('tab') === 'discover') return $this->discover($uid, $before);
        if ($r->query('tab') === 'following') return $this->following($uid, $before);
        return $this->hybrid($uid, max(1, (int) $r->query('page', 1)), (int) $r->query('seed', 1));
    }

    private const HPAGE = 20;

    /**
     * Одна стрічка («Стрічка»): свіжість + взаємодії + «за ким стежу» + верифіковані,
     * трохи випадковості (сід на сесію — пагінація стабільна), не більше 2 підряд від одного автора.
     */
    private function hybrid(int $uid, int $page, int $seed): array
    {
        $ids = $this->followedIds($uid);
        $userIds = Soldier::whereIn('id', $ids)->pluck('user_id');
        $since = now()->subDays(21);
        mt_srand($seed);
        $jit = fn () => mt_rand() / mt_getrandmax() * 0.35;
        $cands = collect();

        $posts = Post::with('soldier:id,slug,callsign,avatar_path,status,user_id')
            ->where('created_at', '>=', $since)
            ->whereHas('soldier', fn ($q) => $q->whereNotIn('status', ['rejected', 'blocked']))
            ->latest('created_at')->limit(300)->get();
        foreach ($posts as $p) {
            $follow = $ids->contains($p->soldier_id);
            $cands->push([
                'k' => 'post', 'at' => $p->created_at, 'author' => $p->soldier_id, 'post' => $p,
                'score' => self::score($p->created_at, $p->likes_count + 2 * $p->shares_count, $follow, $p->soldier?->status === 'verified') + $jit(),
            ]);
        }

        $reposts = PostRepost::whereIn('user_id', $userIds)->where('created_at', '>=', $since)
            ->with(['post.soldier:id,slug,callsign,avatar_path,status,user_id', 'user.soldier:id,slug,callsign,avatar_path'])
            ->latest('created_at')->limit(60)->get();
        foreach ($reposts as $rp) {
            if (! $rp->post || ! $rp->user?->soldier) continue;
            $cands->push([
                'k' => 'repost', 'at' => $rp->created_at, 'author' => $rp->post->soldier_id, 'post' => $rp->post, 'by' => $rp->user->soldier,
                'score' => self::score($rp->created_at, $rp->post->likes_count, true, false) + 0.3 + $jit(),
            ]);
        }

        $social = SocialItem::with('soldier:id,slug,callsign,avatar_path,status')->withCount('comments')
            ->where('is_hidden', false)->whereNotNull('published_at')->where('published_at', '>=', $since)
            ->latest('published_at')->limit(150)->get();
        foreach ($social as $i) {
            $follow = $ids->contains($i->soldier_id);
            $cands->push([
                'k' => 'social', 'at' => $i->published_at, 'author' => $i->soldier_id, 'item' => $i,
                'score' => self::score($i->published_at, (float) $i->metric, $follow, $i->soldier?->status === 'verified') + $jit(),
            ]);
        }

        // різноманіття: від одного автора — не більше 2 підряд (решта — в кінець)
        $seen = []; $main = []; $defer = [];
        foreach ($cands->sortByDesc('score')->values() as $c) {
            $n = $seen[$c['author']] ?? 0;
            if ($n >= 2) { $defer[] = $c; continue; }
            $seen[$c['author']] = $n + 1;
            $main[] = $c;
        }
        $all = collect(array_merge($main, $defer));

        $offset = ($page - 1) * self::HPAGE;
        $slice = $all->slice($offset, self::HPAGE)->values();
        $postsOut = $slice->filter(fn ($c) => $c['k'] !== 'social')->pluck('post')->unique('id')->values();
        $api = Post::apiBatch($postsOut, $uid);

        $items = $slice->map(function ($c) use ($api) {
            if ($c['k'] === 'social') {
                return ['kind' => 'social', 'at' => $c['at']->toIso8601String(), 'soldier' => self::who($c['item']->soldier), 'item' => $c['item']->toApi()];
            }
            $out = ['kind' => 'post', 'at' => $c['at']->toIso8601String(), 'soldier' => self::who($c['post']->soldier), 'post' => $api[$c['post']->id]];
            if ($c['k'] === 'repost') $out['repostedBy'] = self::who($c['by']);
            return $out;
        })->values();

        return ['items' => $items, 'hasMore' => $offset + self::HPAGE < $all->count(), 'next' => $page + 1];
    }

    /** Оцінка: свіжість (період піврозпаду 2 дні) + взаємодії (логарифм) + підписка + верифікація */
    private static function score(Carbon $at, float $engagement, bool $follow, bool $verified): float
    {
        $hours = max(0, $at->diffInHours(now()));
        return exp(-$hours / 48) + 0.35 * log(1 + max(0, $engagement)) + ($follow ? 0.6 : 0) + ($verified ? 0.25 : 0);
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
