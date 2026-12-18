<?php
namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class MonoConnection extends Model
{
    protected $guarded = [];
    /** зміни оновлюють soldiers.updated_at → публічний кеш сторінки інвалідується */
    protected $touches = ['soldier'];
    protected $hidden = ['token'];

    protected function casts(): array
    {
        return ['token' => 'encrypted', 'meta' => 'array', 'last_event_at' => 'datetime'];
    }

    public function soldier() { return $this->belongsTo(Soldier::class); }
    public function jars() { return $this->hasMany(Jar::class); }

    public function webhookUrl(): string
    {
        return rtrim((string) config('pozyvnyi.mono.webhook_base'), '/').'/api/webhooks/monobank/'.$this->webhook_secret;
    }

    public function toApi(): array
    {
        return [
            'driver' => $this->driver,
            'webhookStatus' => $this->webhook_status,
            'lastEventAt' => $this->last_event_at,
            'lastError' => $this->last_error,
            'jars' => $this->jars->map->toApi()->values(),
        ];
    }
}
