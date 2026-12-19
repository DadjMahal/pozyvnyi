<?php
namespace App\Models;

/** Коментар ПОЗИВНОГО до публікації з соцмережі (IG / TikTok / X), показаної на сайті */
class SocialItemComment extends PostComment
{
    public function item() { return $this->belongsTo(SocialItem::class, 'social_item_id'); }
}
