<?php
namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class SocialAccount extends Model
{
    protected $guarded = [];
    protected $hidden = ['access_token', 'refresh_token'];

    protected function casts(): array
    {
        return [
            'access_token' => 'encrypted', 'refresh_token' => 'encrypted',
            'token_expires_at' => 'datetime', 'last_synced_at' => 'datetime', 'auto_import' => 'boolean',
        ];
    }

    public function soldier() { return $this->belongsTo(Soldier::class); }
    public function items() { return $this->hasMany(SocialItem::class); }

    public function toApi(): array
    {
        return [
            'network' => $this->network,
            'handle' => $this->handle,
            'followers' => $this->followers,
            'autoImport' => $this->auto_import,
            'lastSyncedAt' => $this->last_synced_at,
        ];
    }
}
