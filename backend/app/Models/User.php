<?php
namespace App\Models;

use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;

class User extends Authenticatable
{
    use HasApiTokens, Notifiable;

    protected $guarded = [];
    protected $hidden = ['password', 'remember_token'];

    protected function casts(): array
    {
        return ['password' => 'hashed', 'is_blocked' => 'boolean'];
    }

    public function soldier() { return $this->hasOne(Soldier::class); }

    public function hasRole(string ...$roles): bool { return in_array($this->role, $roles, true); }

    public function isStaff(): bool { return $this->hasRole('moderator', 'admin'); }

    public function toApi(): array
    {
        $s = $this->soldier;
        return [
            'id' => $this->id,
            'name' => $this->name,
            'email' => $this->email,
            'phone' => $this->phone,
            'role' => $this->role,
            // новачок з OAuth: роль ще не обрана. Старі акаунти з роллю — не турбуємо онбордом
            'needsRole' => $this->onboarded_at === null && $this->role === null,
            'soldier' => $s ? ['id' => $s->id, 'slug' => $s->slug, 'callsign' => $s->callsign, 'status' => $s->status] : null,
        ];
    }
}
