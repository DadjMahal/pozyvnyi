<?php
namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Report extends Model
{
    protected $guarded = [];
    /** зміни оновлюють soldiers.updated_at → публічний кеш сторінки інвалідується */
    protected $touches = ['soldier'];

    protected function casts(): array
    {
        return ['published_at' => 'datetime'];
    }

    public function soldier() { return $this->belongsTo(Soldier::class); }
    public function goal() { return $this->belongsTo(Goal::class); }
    public function files() { return $this->hasMany(ReportFile::class); }

    public function toApi(bool $confirmed = false): array
    {
        return [
            'id' => $this->id,
            'title' => $this->title,
            'body' => $this->body,
            'goalId' => $this->goal_id,
            'raised' => $this->raised,
            'spent' => $this->spent,
            'status' => $this->status,
            'confirmations' => $this->confirmations_count,
            'confirmed' => $confirmed,
            'receipts' => $this->files->where('kind', 'receipt')->count(),
            'photos' => $this->files->where('kind', 'photo')->map->toApi()->values(),
            'publishedAt' => $this->published_at,
        ];
    }
}
