<?php
namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Verification extends Model
{
    protected $guarded = [];

    protected function casts(): array
    {
        return ['diia_confirmed' => 'boolean', 'reviewed_at' => 'datetime', 'files_purged_at' => 'datetime'];
    }

    public function soldier() { return $this->belongsTo(Soldier::class); }
    public function referrer() { return $this->belongsTo(Soldier::class, 'referrer_soldier_id'); }
    public function reviewer() { return $this->belongsTo(User::class, 'reviewer_id'); }

    public function toApi(): array
    {
        return [
            'id' => $this->id,
            'documentType' => $this->document_type,
            'diiaConfirmed' => $this->diia_confirmed,
            'hasDocument' => (bool) $this->document_path,
            'hasSelfie' => (bool) $this->selfie_path,
            'referrer' => $this->referrer?->only(['id', 'slug', 'callsign', 'trust_score']),
            'status' => $this->status,
            'reviewNote' => $this->review_note,
            'reviewedAt' => $this->reviewed_at,
            'createdAt' => $this->created_at,
            'filesPurged' => (bool) $this->files_purged_at,
        ];
    }
}
