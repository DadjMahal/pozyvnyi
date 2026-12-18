<?php
namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class FunItem extends Model
{
    protected $guarded = [];
    /** зміни оновлюють soldiers.updated_at → публічний кеш сторінки інвалідується */
    protected $touches = ['soldier'];

    public function soldier() { return $this->belongsTo(Soldier::class); }
    public function jar() { return $this->belongsTo(Jar::class); }

    public function toApi(): array
    {
        return ['id' => $this->id, 'emoji' => $this->emoji, 'title' => $this->title, 'price' => $this->price, 'jarId' => $this->jar_id];
    }
}
