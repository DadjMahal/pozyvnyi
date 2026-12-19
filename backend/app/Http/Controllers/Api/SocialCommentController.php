<?php
namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\SocialItem;
use App\Models\SocialItemComment;
use App\Services\OpsecFilter;
use Illuminate\Http\Request;

/** Коментарі ПОЗИВНОГО до публікацій із соцмереж (IG / TikTok / X), що показані на сайті */
class SocialCommentController extends Controller
{
    private const PAGE = 20;

    public function index(Request $r, SocialItem $item)
    {
        abort_if($item->is_hidden, 404);
        $me = $r->user('sanctum')?->id;
        $before = (int) $r->query('before', 0);
        $list = $item->comments()->with('user.soldier')
            ->when($before, fn ($q) => $q->where('id', '<', $before))
            ->orderByDesc('id')->limit(self::PAGE)->get();
        return [
            'comments' => $list->reverse()->values()->map(fn ($c) => $c->toApi($me)),
            'hasMore' => $list->count() === self::PAGE,
            'count' => SocialItemComment::where('social_item_id', $item->id)->count(),
        ];
    }

    public function store(Request $r, SocialItem $item, OpsecFilter $opsec)
    {
        abort_if($item->is_hidden, 404);
        $d = $r->validate(['body' => 'required|string|max:500']);
        $body = trim($d['body']);
        abort_if($body === '', 422, 'Порожній коментар');
        $opsec->assertClean($body);
        $c = SocialItemComment::create(['social_item_id' => $item->id, 'user_id' => $r->user()->id, 'body' => $body]);
        return response()->json($c->load('user.soldier')->toApi($r->user()->id) + ['count' => SocialItemComment::where('social_item_id', $item->id)->count()], 201);
    }

    /** Видалити може автор коментаря, власник військового або модерація */
    public function destroy(Request $r, SocialItemComment $comment)
    {
        $u = $r->user();
        $owner = $comment->item?->soldier?->user_id;
        abort_unless($comment->user_id === $u->id || $owner === $u->id || $u->isStaff(), 403, 'Немає права видалити цей коментар');
        $itemId = $comment->social_item_id;
        $comment->delete();
        return ['count' => SocialItemComment::where('social_item_id', $itemId)->count()];
    }
}
