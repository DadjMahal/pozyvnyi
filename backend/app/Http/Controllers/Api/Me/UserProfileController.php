<?php
namespace App\Http\Controllers\Api\Me;

use App\Http\Controllers\Controller;
use App\Models\Follow;
use App\Models\Soldier;
use App\Models\User;
use App\Services\MediaSanitizer;
use App\Support\Slug;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;

/** Особистий профіль акаунта (для будь-якої ролі): ім'я, опис, аватар, публічність і нік сторінки */
class UserProfileController extends Controller
{
    public function show(Request $r)
    {
        $u = $r->user()->load('soldier');
        return $u->toApi() + ['followingCount' => Follow::where('user_id', $u->id)->count()];
    }

    public function update(Request $r)
    {
        $u = $r->user();
        $d = $r->validate([
            'name' => 'sometimes|string|min:2|max:40',
            'bio' => 'nullable|string|max:280',
            'is_public' => 'sometimes|boolean',
            'slug' => ['nullable', 'string', 'min:3', 'max:30', 'regex:/^[a-z0-9][a-z0-9_-]*$/i', 'unique:users,slug,'.$u->id],
        ]);
        if (array_key_exists('name', $d)) $u->name = $d['name'];
        if (array_key_exists('bio', $d)) $u->bio = $d['bio'];
        if (! empty($d['slug'])) {
            $slug = strtolower($d['slug']);
            abort_if(in_array($slug, config('pozyvnyi.reserved_slugs'), true) || Soldier::where('slug', $slug)->exists(), 422, 'Цей нік уже зайнятий');
            $u->slug = $slug;
        }
        if (array_key_exists('is_public', $d)) $u->is_public = (bool) $d['is_public'];
        if ($u->is_public && ! $u->slug) $u->slug = $this->makeSlug($u->name, $u->id);
        $u->save();
        return $u->load('soldier')->toApi();
    }

    public function uploadAvatar(Request $r, MediaSanitizer $san)
    {
        $u = $r->user();
        $d = $r->validate(['file' => 'required|image|max:10240']);
        if ($u->avatar_path) Storage::disk('public')->delete($u->avatar_path);
        $u->update(['avatar_path' => $san->clean($d['file'], "users/{$u->id}")]);
        return response()->json(['avatarUrl' => Storage::disk('public')->url($u->avatar_path)], 201);
    }

    public function deleteAvatar(Request $r)
    {
        $u = $r->user();
        if ($u->avatar_path) {
            Storage::disk('public')->delete($u->avatar_path);
            $u->update(['avatar_path' => null]);
        }
        return response()->noContent();
    }

    private function makeSlug(string $name, int $uid): string
    {
        $base = Slug::make($name);
        $s = $base; $n = 2;
        while (User::where('slug', $s)->where('id', '!=', $uid)->exists()) $s = $base.$n++;
        return $s;
    }
}
