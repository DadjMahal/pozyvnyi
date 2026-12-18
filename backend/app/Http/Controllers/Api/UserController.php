<?php
namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Follow;
use App\Models\User;
use Illuminate\Support\Facades\Storage;

/** Публічна сторінка донатера. Доступна лише, якщо донатер сам зробив профіль публічним. */
class UserController extends Controller
{
    public function show(string $slug)
    {
        $u = User::where('slug', $slug)->where('is_public', true)->where('is_blocked', false)->first();
        abort_unless($u, 404);
        return [
            'slug' => $u->slug,
            'name' => $u->name,
            'bio' => $u->bio,
            'avatarUrl' => $u->avatar_path ? Storage::disk('public')->url($u->avatar_path) : null,
            'since' => $u->created_at?->format('m.Y'),
            'role' => $u->role,
            'soldier' => $u->soldier ? ['slug' => $u->soldier->slug, 'callsign' => $u->soldier->callsign] : null,
            'followingCount' => Follow::where('user_id', $u->id)->count(),
        ];
    }
}
