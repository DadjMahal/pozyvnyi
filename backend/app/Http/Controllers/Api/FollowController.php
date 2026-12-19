<?php
namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Follow;
use App\Models\Soldier;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;

/**
 * Стеження. Стежити можна за військовими — з будь-якого акаунта (військовий чи донатер).
 * Списки «Стежать» / «Стежу» — публічні для сторінки військового.
 */
class FollowController extends Controller
{
    public function store(Request $r, string $slug)
    {
        $s = $this->target($slug);
        abort_if($s->user_id === $r->user()->id, 422, 'Це ваша сторінка');
        Follow::firstOrCreate(['user_id' => $r->user()->id, 'soldier_id' => $s->id]);
        $s->touch();
        return ['following' => true, 'followers' => $s->follows()->count()];
    }

    public function destroy(Request $r, string $slug)
    {
        $s = $this->target($slug);
        Follow::where(['user_id' => $r->user()->id, 'soldier_id' => $s->id])->delete();
        $s->touch();
        return ['following' => false, 'followers' => $s->follows()->count()];
    }

    /** Список військових, за якими я стежу (картки каталогу) */
    public function mine(Request $r)
    {
        return Follow::where('user_id', $r->user()->id)
            ->with(['soldier.goals', 'soldier.socialAccounts'])
            ->latest()->get()
            ->pluck('soldier')->filter()->values()
            ->map(fn ($s) => $s->toCard());
    }

    /** Хто стежить за військовим */
    public function followers(string $slug)
    {
        $s = $this->publicSoldier($slug);
        $rows = Follow::where('soldier_id', $s->id)->with('user.soldier')->latest('id')->limit(100)->get();
        return [
            'count' => Follow::where('soldier_id', $s->id)->count(),
            'items' => $rows->map(fn ($f) => self::person($f->user))->filter()->values(),
        ];
    }

    /** За ким стежить військовий */
    public function following(string $slug)
    {
        $s = $this->publicSoldier($slug);
        $base = Follow::where('user_id', $s->user_id);
        $rows = (clone $base)->with('soldier')->latest('id')->limit(100)->get();
        return [
            'count' => (clone $base)->count(),
            'items' => $rows->pluck('soldier')->filter()->map(fn ($x) => [
                'kind' => 'soldier', 'name' => $x->callsign, 'href' => '/'.$x->slug, 'roleTitle' => $x->role_title,
                'avatarUrl' => $x->avatar_path ? Storage::disk('public')->url($x->avatar_path) : null,
            ])->values(),
        ];
    }

    private static function person(?User $u): ?array
    {
        if (! $u) return null;
        if ($s = $u->soldier) {
            return [
                'kind' => 'soldier', 'name' => $s->callsign, 'href' => '/'.$s->slug, 'roleTitle' => $s->role_title,
                'avatarUrl' => $s->avatar_path ? Storage::disk('public')->url($s->avatar_path) : null,
            ];
        }
        return [
            'kind' => 'donor',
            'name' => $u->is_public ? $u->name : 'Донатер',
            'href' => $u->is_public && $u->slug ? '/d/'.$u->slug : null,
            'roleTitle' => null,
            'avatarUrl' => $u->is_public && $u->avatar_path ? Storage::disk('public')->url($u->avatar_path) : null,
        ];
    }

    private function target(string $slug): Soldier
    {
        return Soldier::where('slug', $slug)->whereNotIn('status', ['rejected', 'blocked'])->firstOrFail();
    }

    private function publicSoldier(string $slug): Soldier
    {
        return Soldier::where('slug', $slug)->whereNotIn('status', ['rejected', 'blocked'])->firstOrFail();
    }
}
