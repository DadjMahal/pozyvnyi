<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Donation;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;

class DonationFeedController extends Controller
{
    /** Live-стрічка останніх публічних донатів; ?slug= — лише для одного військового (оверлей стріму) */
    public function recent(Request $r)
    {
        $slug = preg_replace('/[^a-z0-9\-_]/i', '', (string) $r->query('slug', ''));
        return Cache::remember('public:recent-donations:'.($slug ?: '*'), 10, function () use ($slug) {
            return Donation::where('is_public', true)
                ->when($slug, fn ($q) => $q->whereHas('soldier', fn ($s) => $s->where('slug', $slug)))
                ->with(['intent:id,label,is_anonymous,donor_name,donor_user_id,content_type', 'soldier:id,slug,callsign'])
                ->latest('occurred_at')->limit(15)->get()
                ->map(fn (Donation $d) => [
                    'id' => $d->id,
                    'name' => $d->publicName(),
                    'label' => $d->publicLabel(),
                    'amount' => $d->amount,
                    'callsign' => $d->soldier?->callsign,
                    'slug' => $d->soldier?->slug,
                    'at' => $d->occurred_at?->toIso8601String(),
                ])->values();
        });
    }
}
