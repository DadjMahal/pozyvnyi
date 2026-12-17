<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Donation;
use Illuminate\Support\Facades\Cache;

class DonationFeedController extends Controller
{
    /** Live-стрічка останніх публічних донатів (для анімованої стрічки під шапкою) */
    public function recent()
    {
        return Cache::remember('public:recent-donations', 10, function () {
            return Donation::where('is_public', true)
                ->with(['intent:id,label,is_anonymous,donor_name', 'soldier:id,slug,callsign'])
                ->latest('occurred_at')->limit(15)->get()
                ->map(fn (Donation $d) => [
                    'name' => $d->publicName(),
                    'label' => $d->publicLabel(),
                    'callsign' => $d->soldier?->callsign,
                    'slug' => $d->soldier?->slug,
                    'at' => $d->occurred_at?->toIso8601String(),
                ])->values();
        });
    }
}
