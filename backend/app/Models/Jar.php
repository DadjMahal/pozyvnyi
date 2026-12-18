<?php
namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Jar extends Model
{
    protected $guarded = [];
    /** зміни оновлюють soldiers.updated_at → публічний кеш сторінки інвалідується */
    protected $touches = ['soldier'];

    protected function casts(): array
    {
        return ['is_primary' => 'boolean', 'last_synced_at' => 'datetime', 'last_polled_at' => 'datetime'];
    }

    public function soldier() { return $this->belongsTo(Soldier::class); }
    public function connection() { return $this->belongsTo(MonoConnection::class, 'mono_connection_id'); }
    public function donations() { return $this->hasMany(Donation::class); }

    // monobank у client-info іноді віддає sendId з префіксом 'jar/' — знімаємо, інакше url виходить /jar/jar/...
    public function setSendIdAttribute($v): void
    {
        $this->attributes['send_id'] = preg_replace('#^jar/#i', '', trim((string) $v));
    }

    public function publicUrl(): string
    {
        return rtrim(config('pozyvnyi.mono.send'), '/').'/jar/'.preg_replace('#^jar/#i', '', $this->send_id);
    }

    public function toApi(): array
    {
        return [
            'id' => $this->id,
            'title' => $this->title,
            'sendId' => $this->send_id,
            'url' => $this->publicUrl(),
            'balance' => $this->balance,
            'goal' => $this->goal_amount,
            'primary' => $this->is_primary,
            'tracked' => (bool) $this->mono_jar_id,
            'lastSyncedAt' => $this->last_synced_at,
        ];
    }
}
