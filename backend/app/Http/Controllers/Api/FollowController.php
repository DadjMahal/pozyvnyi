<?php
namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Follow;
use App\Models\Soldier;
use Illuminate\Http\Request;

/**
 * Стеження. Стежити можна за військовими — з будь-якого акаунта (військовий чи донатер).
 * Донатера стежити не можна: ендпоїнт приймає лише слаг військового.
 */
class FollowController extends Controller
{
    public function store(Request $r, string $slug)
    {
        $s = $this->target($slug);
        abort_if($s->user_id === $r->user()->id, 422, 'Це ваша сторінка');
        Follow::firstOrCreate(['user_id' => $r->user()->id, 'soldier_id' => $s->id]);
        $s->touch(); // інвалідує кешовану публічну сторінку (лічильник стеження)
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

    private function target(string $slug): Soldier
    {
        return Soldier::where('slug', $slug)->whereNotIn('status', ['rejected', 'blocked'])->firstOrFail();
    }
}
