<?php
namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Follow;
use App\Models\Soldier;
use App\Models\User;
use Illuminate\Http\Request;
use App\Services\MediaSanitizer;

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
            ->with(['soldier' => fn ($q) => $q->with(['goals', 'socialAccounts'])->withCount(['reports' => fn ($x) => $x->where('status', 'published')])])
            ->latest()->get()
            ->pluck('soldier')->filter()->values()
            ->map(fn ($s) => $s->toCard());
    }

    /** Хто стежить за військовим */
    public function followers(string $slug)
    {
        $s = $this->target($slug);
        $rows = Follow::where('soldier_id', $s->id)->with('user.soldier')->latest('id')->limit(100)->get();
        return [
            'count' => Follow::where('soldier_id', $s->id)->count(),
            'items' => $rows->map(fn ($f) => self::person($f->user))->filter()->values(),
        ];
    }

    /** За ким стежить військовий */
    public function following(string $slug)
    {
        $s = $this->target($slug);
        $base = Follow::where('user_id', $s->user_id);
        $rows = (clone $base)->with('soldier')->latest('id')->limit(100)->get();
        return [
            'count' => (clone $base)->count(),
            'items' => $rows->pluck('soldier')->filter()->map(fn ($x) => [
                'kind' => 'soldier', 'name' => $x->callsign, 'href' => '/'.$x->slug, 'roleTitle' => $x->role_title,
                'avatarUrl' => MediaSanitizer::url($x->avatar_path),
            ])->values(),
        ];
    }

    private static function person(?User $u): ?array
    {
        if (! $u) return null;
        if ($s = $u->soldier) {
            return [
                'kind' => 'soldier', 'name' => $s->callsign, 'href' => '/'.$s->slug, 'roleTitle' => $s->role_title,
                'avatarUrl' => MediaSanitizer::url($s->avatar_path),
            ];
        }
        return [
            'kind' => 'donor',
            'name' => $u->is_public ? $u->name : 'Донатер',
            'href' => $u->is_public && $u->slug ? '/d/'.$u->slug : null,
            'roleTitle' => null,
            'avatarUrl' => $u->is_public && MediaSanitizer::url($u->avatar_path),
        ];
    }

    private function target(string $slug): Soldier
    {
        return Soldier::where('slug', $slug)->whereNotIn('status', ['rejected', 'blocked'])->firstOrFail();
    }
}
