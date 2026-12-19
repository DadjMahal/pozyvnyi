<?php
namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Post;
use App\Models\PostComment;
use App\Models\PostRevision;
use App\Models\PostRepost;
use App\Models\PostSave;
use App\Services\OpsecFilter;
use Illuminate\Http\Request;

/** Коментарі, репости, збереження і шеринг публікацій */
class PostEngagementController extends Controller
{
    private const PAGE = 20;

    public function comments(Request $r, Post $post)
    {
        $me = $r->user('sanctum')?->id;
        $before = (int) $r->query('before', 0);
        $list = $post->comments()->with('user.soldier')
            ->when($before, fn ($q) => $q->where('id', '<', $before))
            ->orderByDesc('id')->limit(self::PAGE)->get();
        return [
            'comments' => $list->reverse()->values()->map(fn ($c) => $c->toApi($me)),
            'hasMore' => $list->count() === self::PAGE,
            'count' => $post->comments()->count(),
        ];
    }

    public function store(Request $r, Post $post, OpsecFilter $opsec)
    {
        $d = $r->validate(['body' => 'required|string|max:500']);
        $body = trim($d['body']);
        abort_if($body === '', 422, 'Порожній коментар');
        $opsec->assertClean($body);
        $c = $post->comments()->create(['user_id' => $r->user()->id, 'body' => $body]);
        return response()->json($c->load('user.soldier')->toApi($r->user()->id) + ['count' => $post->comments()->count()], 201);
    }

    /** Видалити може автор коментаря, автор поста або модерація */
    public function destroyComment(Request $r, PostComment $comment)
    {
        $u = $r->user();
        $owner = $comment->post?->soldier?->user_id;
        abort_unless($comment->user_id === $u->id || $owner === $u->id || $u->isStaff(), 403, 'Немає права видалити цей коментар');
        $postId = $comment->post_id;
        $comment->delete();
        return ['count' => PostComment::where('post_id', $postId)->count()];
    }

    public function repost(Request $r, Post $post)
    {
        $key = ['post_id' => $post->id, 'user_id' => $r->user()->id];
        $removed = PostRepost::where($key)->delete();
        if (! $removed) PostRepost::create($key);
        return ['reposted' => ! $removed, 'count' => PostRepost::where('post_id', $post->id)->count()];
    }

    public function save(Request $r, Post $post)
    {
        $key = ['post_id' => $post->id, 'user_id' => $r->user()->id];
        $removed = PostSave::where($key)->delete();
        if (! $removed) PostSave::create($key);
        return ['saved' => ! $removed];
    }

    public function share(Request $r, Post $post)
    {
        $post->increment('shares_count');
        return ['shares' => (int) $post->fresh()->shares_count];
    }

    /** Збережене (новіші — перші) */
    public function saved(Request $r)
    {
        $uid = $r->user()->id;
        $ids = PostSave::where('user_id', $uid)->orderByDesc('id')->limit(40)->pluck('post_id');
        $posts = Post::whereIn('id', $ids)->with('soldier:id,slug,callsign,avatar_path')->get()
            ->sortBy(fn ($p) => $ids->search($p->id))->values();
        $api = Post::apiBatch($posts, $uid);
        return ['items' => $posts->map(fn ($p) => [
            'kind' => 'post', 'at' => $p->created_at->toIso8601String(),
            'soldier' => FeedController::who($p->soldier), 'post' => $api[$p->id],
        ])->values()];
    }

    /** Редагування публікації: попередній текст іде в історію змін */
    public function update(Request $r, Post $post, OpsecFilter $opsec)
    {
        $u = $r->user();
        abort_unless($post->soldier?->user_id === $u->id || $u->isStaff(), 403, 'Немає права редагувати цю публікацію');
        $d = $r->validate(['body' => 'required|string|max:2000']);
        $body = trim($d['body']);
        abort_if($body === '', 422, 'Порожній текст');
        $opsec->assertClean($body);
        if ($body !== $post->body) {
            PostRevision::create(['post_id' => $post->id, 'body' => $post->body]);
            $post->update(['body' => $body, 'edited_at' => now()]);
        }
        return Post::apiBatch(collect([$post->fresh()]), $u->id)[$post->id];
    }

    /** Історія змін: поточна версія + попередні (новіші — перші) */
    public function history(Request $r, Post $post)
    {
        $revs = $post->revisions()->get()->map(fn ($v) => ['body' => $v->body, 'createdAt' => $v->created_at?->toIso8601String()]);
        return ['current' => $post->body, 'editedAt' => $post->edited_at?->toIso8601String(), 'revisions' => $revs->values()];
    }
}
