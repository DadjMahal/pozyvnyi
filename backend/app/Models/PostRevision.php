<?php
namespace App\Models;

use Illuminate\Database\Eloquent\Model;

/** Попередня версія тексту публікації (історія змін) */
class PostRevision extends Model
{
    protected $guarded = [];

    public function post() { return $this->belongsTo(Post::class); }
}
