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
use App\Services\MediaSanitizer;

/** Стрічка: за ким стежу, їхні репости, свіже і популярне; сторінки — за сідом сесії (стабільна пагінація). */
class FeedController extends Controller
{
    private const HPAGE = 20;

    public function index(Request $r)
    {
        return $this->hybrid($r->user()->id, max(1, (int) $r->query('page', 1)), (int) $r->query('seed', 1));
    }

    /**
     * Одна стрічка («Стрічка»): свіжість + взаємодії + «за ким стежу» + верифіковані,
     * трохи випадковості (сід на сесію — пагінація стабільна), не більше 2 підряд від одного автора.
     */
    private function hybrid(int $uid, int $page, int $seed): array
    {
        $ids = $this->followedIds($uid);
        $userIds = Soldier::whereIn('id', $ids)->pluck('user_id');
        $since = now()->subDays(21);
        // власний генератор із сідом: глобальний mt_srand робив би передбачуваними всі інші випадкові значення процесу
        $rnd = new \Random\Randomizer(new \Random\Engine\Mt19937($seed));
        $jit = fn () => $rnd->getInt(0, 1000) / 1000 * 0.35;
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

    public static function who(?Soldier $s): array
    {
        return ['slug' => $s?->slug, 'callsign' => $s?->callsign ?? '', 'avatarUrl' => MediaSanitizer::url($s?->avatar_path)];
    }
}
