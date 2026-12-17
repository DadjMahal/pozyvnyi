<?php
namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Storage;

class Post extends Model
{
    protected $guarded = [];

    public function soldier() { return $this->belongsTo(Soldier::class); }

    public function toApi(bool $liked = false): array
    {
        return [
            'id' => $this->id,
            'body' => $this->body,
            'mediaType' => $this->media_type,
            'mediaUrl' => $this->media_path ? Storage::disk('public')->url($this->media_path) : null,
            'likes' => $this->likes_count,
            'liked' => $liked,
            'createdAt' => $this->created_at,
        ];
    }
}
