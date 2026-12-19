<?php
namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Post;
use App\Models\PostLike;
use App\Models\PostRepost;
use App\Models\PostRevision;
use App\Models\PostSave;
use App\Models\SocialItem;
use App\Services\OpsecFilter;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/** Взаємодія з публікаціями: позначки (лайк, репост, збережене), коментарі, шеринг, редагування */
class PostEngagementController extends Controller
{
    private const PAGE = 20;
    private const MARKS = ['like' => PostLike::class, 'repost' => PostRepost::class, 'save' => PostSave::class];

    /**
     * Позначка like | repost | save. Ідемпотентно: PUT ставить, DELETE знімає — клієнт передає бажаний стан,
     * тож повтор запиту, подвійний тап чи друга вкладка не «перемикають назад».
     * Рядок поста блокується на час операції; лічильник лайків завжди рахується з таблиці.
     */
    public function mark(Request $r, Post $post, string $mark)
    {
        $model = self::MARKS[$mark];
        $key = ['post_id' => $post->id, 'user_id' => $r->user()->id];
        $on = $r->isMethod('PUT');
        $count = DB::transaction(function () use ($model, $key, $on, $post, $mark) {
            Post::whereKey($post->id)->lockForUpdate()->value('id');
            if ($on) $model::insertOrIgnore($key + ['created_at' => now(), 'updated_at' => now()]); // unique(post_id, user_id)
            else $model::where($key)->delete();
            $count = $model::where('post_id', $post->id)->count();
            if ($mark === 'like') Post::whereKey($post->id)->toBase()->update(['likes_count' => $count]);
            return $count;
        });
        $post->soldier?->forgetPublic(); // гості бачать лічильник без затримки кешу
        return ['on' => $on, 'count' => $count];
    }

    public function share(Post $post)
    {
        $post->increment('shares_count');
        $post->soldier?->forgetPublic();
        return ['shares' => (int) $post->shares_count];
    }

    /** Збережене (новіші — перші) */
    public function saved(Request $r)
    {
        $uid = $r->user()->id;
        $ids = PostSave::where('user_id', $uid)->orderByDesc('id')->limit(40)->pluck('post_id');
        $posts = Post::whereIn('id', $ids)->with('soldier:id,user_id,slug,callsign,avatar_path')->get()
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
        $body = trim($r->validate(['body' => 'required|string|max:3000'])['body']); // та сама межа, що й при створенні
        abort_if($body === '', 422, 'Порожній текст');
        $opsec->assertClean($body);
        if ($body !== $post->body) {
            PostRevision::create(['post_id' => $post->id, 'body' => $post->body]);
            $post->update(['body' => $body, 'edited_at' => now()]);
            $post->soldier?->forgetPublic();
        }
        return Post::apiBatch([$post], $u->id)[$post->id];
    }

    /** Історія змін: поточна версія + попередні (новіші — перші) */
    public function history(Post $post)
    {
        $revs = $post->revisions()->get()->map(fn ($v) => ['body' => $v->body, 'createdAt' => $v->created_at?->toIso8601String()]);
        return ['current' => $post->body, 'editedAt' => $post->edited_at?->toIso8601String(), 'revisions' => $revs->values()];
    }

    // ---- коментарі: один код для публікацій сайту (posts) і публікацій із соцмереж (social-items) ----

    private function parent(string $kind, int $id): Post|SocialItem
    {
        return $kind === 'posts' ? Post::findOrFail($id) : SocialItem::where('is_hidden', false)->findOrFail($id);
    }

    public function comments(Request $r, string $kind, int $id)
    {
        $parent = $this->parent($kind, $id);
        $me = $r->user('sanctum')?->id;
        $before = (int) $r->query('before', 0);
        $list = $parent->comments()->with('user.soldier')
            ->when($before, fn ($q) => $q->where('id', '<', $before))
            ->latest('id')->limit(self::PAGE)->get();
        return [
            'comments' => $list->reverse()->values()->map(fn ($c) => $c->toApi($me)),
            'hasMore' => $list->count() === self::PAGE,
            'count' => $parent->comments()->count(),
        ];
    }

    public function comment(Request $r, string $kind, int $id, OpsecFilter $opsec)
    {
        $parent = $this->parent($kind, $id);
        $body = trim($r->validate(['body' => 'required|string|max:500'])['body']);
        abort_if($body === '', 422, 'Порожній коментар');
        $opsec->assertClean($body);
        $c = $parent->comments()->create(['user_id' => $r->user()->id, 'body' => $body]);
        $parent->soldier?->forgetPublic();
        return response()->json($c->load('user.soldier')->toApi($r->user()->id) + ['count' => $parent->comments()->count()], 201);
    }

    /** Видалити може автор коментаря, автор публікації або модерація */
    public function uncomment(Request $r, string $kind, int $id, int $comment)
    {
        $parent = $this->parent($kind, $id);
        $c = $parent->comments()->findOrFail($comment);
        $u = $r->user();
        abort_unless($c->user_id === $u->id || $parent->soldier?->user_id === $u->id || $u->isStaff(), 403, 'Немає права видалити цей коментар');
        $c->delete();
        $parent->soldier?->forgetPublic();
        return ['count' => $parent->comments()->count()];
    }
}
