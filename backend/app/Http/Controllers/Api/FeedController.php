<?php
namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Follow;
use App\Models\Post;
use App\Models\PostLike;
use App\Models\Soldier;
use App\Models\SocialItem;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;

/** Стрічка: пости й публікації соцмереж військових, за якими я стежу. Курсор — час (before). */
class FeedController extends Controller
{
    private const PAGE = 20;

    public function index(Request $r)
    {
        $me = $r->user();
        $ids = Follow::where('user_id', $me->id)
            ->whereHas('soldier', fn ($q) => $q->whereNotIn('status', ['rejected', 'blocked']))
            ->pluck('soldier_id');
        $before = $r->filled('before') ? Carbon::parse($r->query('before')) : now()->addMinute();

        $posts = Post::whereIn('soldier_id', $ids)->where('created_at', '<', $before)
            ->with('soldier:id,slug,callsign,avatar_path')->latest('created_at')->limit(self::PAGE)->get();
        $social = SocialItem::whereIn('soldier_id', $ids)->where('is_hidden', false)
            ->whereNotNull('published_at')->where('published_at', '<', $before)
            ->with('soldier:id,slug,callsign,avatar_path')->latest('published_at')->limit(self::PAGE)->get();

        $liked = PostLike::where('user_id', $me->id)->whereIn('post_id', $posts->pluck('id'))->pluck('post_id')->flip();

        $items = $posts->map(fn (Post $p) => [
            'kind' => 'post',
            'at' => $p->created_at->toIso8601String(),
            'soldier' => self::who($p->soldier),
            'post' => $p->toApi($liked->has($p->id)),
        ])->concat($social->map(fn (SocialItem $i) => [
            'kind' => 'social',
            'at' => $i->published_at->toIso8601String(),
            'soldier' => self::who($i->soldier),
            'item' => $i->toApi(),
        ]))->sortByDesc('at')->take(self::PAGE)->values();

        return [
            'items' => $items,
            'hasMore' => $posts->count() + $social->count() >= 2 * self::PAGE,
            'next' => $items->last()['at'] ?? null,
        ];
    }

    private static function who(?Soldier $s): array
    {
        return [
            'slug' => $s?->slug,
            'callsign' => $s?->callsign ?? '',
            'avatarUrl' => $s?->avatar_path ? Storage::disk('public')->url($s->avatar_path) : null,
        ];
    }
}
