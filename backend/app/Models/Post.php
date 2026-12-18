<?php
namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Storage;

class Post extends Model
{
    protected $guarded = [];

    protected function casts(): array
    {
        return ['media_paths' => 'array', 'media_types' => 'array'];
    }

    public function soldier() { return $this->belongsTo(Soldier::class); }

    public function toApi(bool $liked = false): array
    {
        $paths = $this->media_paths ?? ($this->media_path ? [$this->media_path] : []);
        $types = $this->media_types ?? array_fill(0, count($paths), 'photo');
        return [
            'id' => $this->id,
            'body' => $this->body,
            'mediaType' => $this->media_type,
            'mediaUrl' => $this->media_path ? Storage::disk('public')->url($this->media_path) : null,
            'media' => collect($paths)->map(fn ($p, $i) => [
                'url' => Storage::disk('public')->url($p),
                'type' => $types[$i] ?? 'photo',
            ])->all(),
            'likes' => $this->likes_count,
            'liked' => $liked,
            'createdAt' => $this->created_at,
        ];
    }
}
