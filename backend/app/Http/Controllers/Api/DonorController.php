<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Donation;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;

/** Особистий кабінет донатера (і військового-донатера): куди і скільки він допоміг. */
class DonorController extends Controller
{
    public function index(Request $r)
    {
        $mine = fn () => Donation::whereHas('intent', fn ($i) => $i->where('donor_user_id', $r->user()->id));
        $agg = $mine()->toBase()->selectRaw('COALESCE(SUM(amount), 0) AS total, COUNT(*) AS cnt, COUNT(DISTINCT soldier_id) AS soldiers, MAX(occurred_at) AS last_at')->first();

        return [
            'stats' => [
                'total' => (int) $agg->total,
                'count' => (int) $agg->cnt,
                'soldiers' => (int) $agg->soldiers,
                'lastAt' => $agg->last_at ? Carbon::parse($agg->last_at)->toIso8601String() : null,
            ],
            'items' => $mine()->with(['soldier:id,slug,callsign', 'intent.donor:id,name'])->latest('occurred_at')->limit(50)->get()
                ->map(fn (Donation $d) => [
                    'amount' => $d->amount,
                    'label' => $d->publicLabel(),
                    'callsign' => $d->soldier?->callsign,
                    'slug' => $d->soldier?->slug,
                    'at' => $d->occurred_at?->toIso8601String(),
                ])->values(),
        ];
    }
}
