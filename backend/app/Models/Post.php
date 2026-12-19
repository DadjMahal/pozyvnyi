<?php
namespace App\Models;

use App\Services\MediaSanitizer;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\DB;

class Post extends Model
{
    protected $guarded = [];

    protected function casts(): array
    {
        return ['media_paths' => 'array', 'media_types' => 'array', 'edited_at' => 'datetime'];
    }

    protected static function booted(): void
    {
        // файли поста (і мініатюри) не лишаються на диску після видалення
        static::deleted(fn (Post $p) => MediaSanitizer::delete($p->mediaPaths()));
    }

    public function soldier() { return $this->belongsTo(Soldier::class); }
    public function comments() { return $this->hasMany(PostComment::class); }
    public function reposts() { return $this->hasMany(PostRepost::class); }
    public function revisions() { return $this->hasMany(PostRevision::class)->orderByDesc('id'); }

    /** @return string[] */
    public function mediaPaths(): array
    {
        return $this->media_paths ?? ($this->media_path ? [$this->media_path] : []);
    }

    /** $flags — персональні прапорці й лічильники з apiBatch (без них — нейтральні значення) */
    public function toApi(array $flags = []): array
    {
        $types = $this->media_types ?? [];
        return $flags + [
            'id' => $this->id,
            'body' => $this->body,
            'media' => collect($this->mediaPaths())->map(fn ($p, $i) => ['url' => MediaSanitizer::url($p), 'type' => $types[$i] ?? $this->media_type ?? 'photo'])->values()->all(),
            'likes' => (int) $this->likes_count,
            'sharesCount' => (int) $this->shares_count,
            'edited' => $this->edited_at !== null,
            'editedAt' => $this->edited_at?->toIso8601String(),
            'createdAt' => $this->created_at,
            'liked' => false, 'reposted' => false, 'saved' => false, 'mine' => false,
            'commentsCount' => 0, 'repostsCount' => 0, 'latestComments' => [],
        ];
    }

    /**
     * Пости з прапорцями поточного користувача фіксованою кількістю запитів (без N+1). Ключ — id поста.
     * Лічильники, «мій пост» і два останні коментарі кожного поста — пакетно.
     */
    public static function apiBatch(iterable $posts, ?int $uid): array
    {
        $list = new Collection(collect($posts)->values()->all());
        if ($list->isEmpty()) return [];
        $ids = $list->modelKeys();
        $list->loadCount(['comments', 'reposts']);

        // два останні коментарі на кожен пост — одним запитом (row_number в межах поста)
        $top = DB::table('post_comments')->select('id')
            ->selectRaw('row_number() over (partition by post_id order by id desc) as rn')
            ->whereIn('post_id', $ids);
        $recent = PostComment::query()->select('post_comments.*')
            ->joinSub($top, 't', fn ($j) => $j->on('post_comments.id', '=', 't.id'))
            ->where('t.rn', '<=', 2)->with('user.soldier')
            ->orderByDesc('post_comments.id')->get()->groupBy('post_id');

        $marked = fn (string $model) => $uid ? $model::where('user_id', $uid)->whereIn('post_id', $ids)->pluck('post_id')->flip() : collect();
        [$liked, $reposted, $saved] = [$marked(PostLike::class), $marked(PostRepost::class), $marked(PostSave::class)];
        $mySoldier = $uid ? Soldier::where('user_id', $uid)->value('id') : null;

        return $list->mapWithKeys(fn (Post $p) => [$p->id => $p->toApi([
            'liked' => $liked->has($p->id), 'reposted' => $reposted->has($p->id), 'saved' => $saved->has($p->id),
            'mine' => $mySoldier !== null && $p->soldier_id === $mySoldier,
            'commentsCount' => (int) $p->comments_count, 'repostsCount' => (int) $p->reposts_count,
            'latestComments' => ($recent[$p->id] ?? collect())->reverse()->map(fn (PostComment $c) => $c->toApi($uid))->values()->all(),
        ])])->all();
    }
}
