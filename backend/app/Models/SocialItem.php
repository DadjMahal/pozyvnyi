<?php
namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class SocialItem extends Model
{
    protected $guarded = [];

    protected function casts(): array
    {
        return ['published_at' => 'datetime', 'is_pinned' => 'boolean', 'is_hidden' => 'boolean'];
    }

    public function account() { return $this->belongsTo(SocialAccount::class, 'social_account_id'); }
    public function comments() { return $this->hasMany(SocialItemComment::class)->orderBy('id'); }
    public function soldier() { return $this->belongsTo(Soldier::class); }

    public function toApi(): array
    {
        return [
            'id' => $this->id,
            'network' => $this->network,
            'type' => $this->type,
            'caption' => $this->caption,
            'coverUrl' => $this->cover_url,
            'permalink' => $this->permalink,
            'embedUrl' => $this->embed_url,
            'metric' => $this->metric,
            'duration' => $this->duration,
            'publishedAt' => $this->published_at,
            'pinned' => $this->is_pinned,
            'hidden' => $this->is_hidden,
            'commentsCount' => $this->comments_count ?? SocialItemComment::where('social_item_id', $this->id)->count(),
        ];
    }
}
