<?php
namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Storage;

class PostComment extends Model
{
    protected $guarded = [];

    public function post() { return $this->belongsTo(Post::class); }
    public function user() { return $this->belongsTo(User::class); }

    public function toApi(?int $me = null): array
    {
        $u = $this->user;
        $s = $u?->soldier;
        return [
            'id' => $this->id,
            'body' => $this->body,
            'createdAt' => $this->created_at?->toIso8601String(),
            'mine' => $me !== null && $this->user_id === $me,
            'author' => [
                'name' => $s?->callsign ?? $u?->name ?? 'Користувач',
                'slug' => $s?->slug,
                'avatarUrl' => $s?->avatar_path ? Storage::disk('public')->url($s->avatar_path) : null,
            ],
        ];
    }
}
