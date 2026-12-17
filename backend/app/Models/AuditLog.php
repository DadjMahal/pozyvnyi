<?php
namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class AuditLog extends Model
{
    public const UPDATED_AT = null;
    protected $guarded = [];

    protected function casts(): array { return ['meta' => 'array']; }

    public function actor() { return $this->belongsTo(User::class, 'actor_id'); }

    public static function record(?User $actor, string $action, ?Model $subject = null, array $meta = []): void
    {
        static::create([
            'actor_id' => $actor?->id,
            'action' => $action,
            'subject_type' => $subject ? class_basename($subject) : null,
            'subject_id' => $subject?->getKey(),
            'meta' => $meta ?: null,
            'ip' => request()?->ip(),
        ]);
    }
}
