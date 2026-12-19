<?php
namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Storage;

class Post extends Model
{
    protected $guarded = [];

    protected function casts(): array
    {
        return ['media_paths' => 'array', 'media_types' => 'array', 'edited_at' => 'datetime'];
    }

    public function soldier() { return $this->belongsTo(Soldier::class); }
    public function comments() { return $this->hasMany(PostComment::class); }
    public function reposts() { return $this->hasMany(PostRepost::class); }

    public function toApi(bool $liked = false, bool $reposted = false, bool $saved = false, ?int $comments = null, ?int $reposts = null, bool $mine = false, array $latest = []): array
    {
        $paths = $this->media_paths ?? ($this->media_path ? [$this->media_path] : []);
        $types = $this->media_types ?? array_fill(0, count($paths), 'photo');
        return [
            'id' => $this->id,
            'body' => $this->body,
            'mediaType' => $this->media_type,
            'mediaUrl' => $this->media_path ? Storage::disk('public')->url($this->media_path) : null,
            'media' => collect($paths)->map(fn ($p, $i) => ['url' => Storage::disk('public')->url($p), 'type' => $types[$i] ?? 'photo'])->values()->all(),
            'likes' => $this->likes_count,
            'liked' => $liked,
            'reposted' => $reposted,
            'saved' => $saved,
            'commentsCount' => $comments ?? $this->comments()->count(),
            'repostsCount' => $reposts ?? $this->reposts()->count(),
            'sharesCount' => (int) $this->shares_count,
            'mine' => $mine,
            'edited' => $this->edited_at !== null,
            'editedAt' => $this->edited_at?->toIso8601String(),
            'latestComments' => $latest,
            'createdAt' => $this->created_at,
        ];
    }

    public function revisions() { return $this->hasMany(PostRevision::class)->orderByDesc('id'); }

    /** Пости з прапорцями поточного користувача одним набором запитів (без N+1). Ключ — id поста. */
    public static function apiBatch(Collection $posts, ?int $uid): array
    {
        $ids = $posts->pluck('id');
        $flags = fn (string $model) => $uid ? $model::where('user_id', $uid)->whereIn('post_id', $ids)->pluck('post_id')->flip() : collect();
        $liked = $flags(PostLike::class);
        $rep = $flags(PostRepost::class);
        $sav = $flags(PostSave::class);
        $comments = PostComment::whereIn('post_id', $ids)->selectRaw('post_id, count(*) as c')->groupBy('post_id')->pluck('c', 'post_id');
        $reposts = PostRepost::whereIn('post_id', $ids)->selectRaw('post_id, count(*) as c')->groupBy('post_id')->pluck('c', 'post_id');
        // два останні коментарі кожного поста — одним запитом (від старих до нових)
        $latest = $ids->isEmpty() ? collect() : PostComment::with('user.soldier')->whereIn('post_id', $ids)->orderByDesc('id')->get()->groupBy('post_id');
        return $posts->mapWithKeys(fn (Post $p) => [$p->id => $p->toApi(
            $liked->has($p->id), $rep->has($p->id), $sav->has($p->id),
            (int) ($comments[$p->id] ?? 0), (int) ($reposts[$p->id] ?? 0),
            $uid !== null && $p->loadMissing('soldier:id,user_id')->soldier?->user_id === $uid,
            ($latest[$p->id] ?? collect())->take(2)->reverse()->map(fn ($c) => $c->toApi($uid))->values()->all(),
        )])->all();
    }
}
