<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Donation;

/** Особистий кабінет донатера (і військового-донатера): куди і скільки він допоміг. */
class DonorController extends Controller
{
    public function index(\Illuminate\Http\Request $r)
    {
        $q = Donation::whereHas('intent', fn ($i) => $i->where('user_id', $r->user()->id))
            ->with(['soldier:id,slug,callsign', 'intent:id,label,is_anonymous,donor_name,user_id']);

        $all = (clone $q)->get();
        return [
            'stats' => [
                'total' => (int) $all->sum('amount'),
                'count' => $all->count(),
                'soldiers' => $all->pluck('soldier.id')->unique()->filter()->count(),
                'lastAt' => $all->max('occurred_at')?->toIso8601String(),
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
