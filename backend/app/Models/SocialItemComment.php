<?php
namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Storage;

/** Коментар до публікації з соцмережі, показаної на ПОЗИВНОМУ */
class SocialItemComment extends Model
{
    protected $guarded = [];

    public function item() { return $this->belongsTo(SocialItem::class, 'social_item_id'); }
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
