<?php
namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\Donation;
use App\Models\DonationIntent;
use App\Models\MonoConnection;
use App\Services\Donations\DonationMatcher;
use App\Services\Monobank\MonobankClient;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use RuntimeException;

/** Відстеження донатів: надходження, наміри, ручне зіставлення, стан підключень monobank */
class FinanceController extends Controller
{
    public function donations(Request $r)
    {
        $m = $r->query('match');
        return Donation::with(['soldier:id,slug,callsign', 'intent', 'goal:id,title', 'jar:id,title'])
            ->when($m === 'matched', fn ($q) => $q->whereNotNull('intent_id'))
            ->when($m === 'unmatched', fn ($q) => $q->whereNull('intent_id'))
            ->when($m === 'ambiguous', fn ($q) => $q->where('match_method', 'ambiguous'))
            ->when($r->query('soldier'), fn ($q, $id) => $q->where('soldier_id', $id))
            ->latest('occurred_at')->paginate(50)->through(fn ($d) => $d->toApi(true));
    }

    public function intents(Request $r)
    {
        return DonationIntent::with(['soldier:id,slug,callsign', 'donation'])
            ->when($r->query('status'), fn ($q, $s) => $q->where('status', $s))
            ->when($r->query('code'), fn ($q, $c) => $q->where('code', strtoupper(preg_replace('/^PZ-?/i', '', $c))))
            ->latest()->paginate(50)->through(fn ($i) => $i->toAdmin());
    }

    /** Кандидати для ручного зіставлення: наміри тієї ж банки ±3 год */
    public function candidates(Donation $donation)
    {
        return DonationIntent::where('jar_id', $donation->jar_id)->whereNull('donation_id')
            ->whereBetween('created_at', [$donation->occurred_at->copy()->subHours(3), $donation->occurred_at->copy()->addMinutes(10)])
            ->limit(50)->get()
            ->sortBy(fn ($i) => abs($i->suggested_amount - $donation->amount))
            ->take(20)->values()->map->toAdmin();
    }

    public function match(Request $r, Donation $donation, DonationMatcher $matcher)
    {
        $code = strtoupper(preg_replace('/^PZ-?/i', '', $r->validate(['code' => 'required|string'])['code']));
        $intent = DonationIntent::where('code', $code)->where('soldier_id', $donation->soldier_id)->firstOrFail();
        abort_if($intent->donation_id && $intent->donation_id !== $donation->id, 422, 'Цей намір уже зіставлено з іншим платежем');
        $matcher->manualMatch($donation, $intent);
        AuditLog::record($r->user(), 'donation.matched', $donation, ['intent' => $intent->displayCode()]);
        return $donation->fresh(['intent', 'goal'])->toApi(true);
    }

    public function unmatch(Request $r, Donation $donation, DonationMatcher $matcher)
    {
        $matcher->unlink($donation);
        AuditLog::record($r->user(), 'donation.unmatched', $donation);
        return $donation->fresh()->toApi(true);
    }

    public function connections()
    {
        return MonoConnection::with(['soldier:id,slug,callsign', 'jars'])->latest('updated_at')->paginate(50)
            ->through(fn ($c) => $c->toApi() + ['id' => $c->id, 'soldier' => $c->soldier, 'updatedAt' => $c->updated_at]);
    }

    public function resubscribe(Request $r, MonoConnection $connection, MonobankClient $mono)
    {
        abort_if($connection->driver !== 'personal' || ! $connection->token, 422, 'Підключення без токена');
        try {
            $mono->setWebhook($connection->token, $connection->webhookUrl());
            $connection->update(['webhook_status' => 'subscribed', 'last_error' => null]);
        } catch (RuntimeException $e) {
            $connection->update(['webhook_status' => 'error', 'last_error' => Str::limit($e->getMessage(), 250)]);
        }
        AuditLog::record($r->user(), 'monobank.resubscribe', $connection);
        return $connection->fresh('jars')->toApi();
    }
}
