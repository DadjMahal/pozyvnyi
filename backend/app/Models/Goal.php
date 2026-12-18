<?php
namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Goal extends Model
{
    protected $guarded = [];
    /** зміни оновлюють soldiers.updated_at → публічний кеш сторінки інвалідується */
    protected $touches = ['soldier'];

    protected function casts(): array
    {
        return ['is_urgent' => 'boolean', 'closed_at' => 'datetime'];
    }

    public function soldier() { return $this->belongsTo(Soldier::class); }
    public function jar() { return $this->belongsTo(Jar::class); }
    public function report() { return $this->hasOne(Report::class); }

    public function toApi(): array
    {
        return [
            'id' => $this->id,
            'title' => $this->title,
            'description' => $this->description,
            'target' => $this->target,
            'raised' => $this->raised,
            'urgent' => $this->is_urgent,
            'closed' => $this->status === 'closed',
            'closedAt' => $this->closed_at,
            'jarId' => $this->jar_id,
        ];
    }
}
