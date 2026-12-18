<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Donation;

/** Особистий кабінет донатера (і військового-донатера): куди і скільки він допоміг. */
class DonorController extends Controller
{
    public function index(\Illuminate\Http\Request $r)
    {
        // колонка — donor_user_id (була помилка user_id → SQL-виняток, кабінет донатера не відкривався)
        $q = Donation::whereHas('intent', fn ($i) => $i->where('donor_user_id', $r->user()->id))
            ->with(['soldier:id,slug,callsign', 'intent:id,label,is_anonymous,donor_name,donor_user_id,content_type']);

        // агрегати — у БД, без вивантаження всіх донатів у пам'ять
        $agg = (clone $q)->toBase()->selectRaw('COALESCE(SUM(amount),0) s, COUNT(*) c, COUNT(DISTINCT soldier_id) d, MAX(occurred_at) l')->first();
        return [
            'stats' => [
                'total' => (int) $agg->s,
                'count' => (int) $agg->c,
                'soldiers' => (int) $agg->d,
                'lastAt' => $agg->l ? \Illuminate\Support\Carbon::parse($agg->l)->toIso8601String() : null,
            ],
            'items' => $q->latest('occurred_at')->limit(50)->get()->map(fn (Donation $d) => [
                'amount' => $d->amount,
                'label' => $d->publicLabel(),
                'name' => $d->publicName(),
                'callsign' => $d->soldier?->callsign,
                'slug' => $d->soldier?->slug,
                'at' => $d->occurred_at?->toIso8601String(),
            ])->values(),
        ];
    }
}
