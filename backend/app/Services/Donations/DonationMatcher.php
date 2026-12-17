<?php
namespace App\Services\Donations;

use App\Models\Donation;
use App\Models\DonationIntent;
use App\Models\Goal;
use App\Models\Jar;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/**
 * Зіставляє надходження в банку (StatementItem з monobank) з наміром донату на нашому сайті.
 *
 * Порядок (від найнадійнішого):
 *  1. code          — код PZ-XXXXX у коментарі платежу                       (100%)
 *  2. amount_tag    — сума з "кодовими копійками" збіглась рівно з одним наміром (90%)
 *  3. amount_window — базова сума збіглась рівно з одним наміром у вікні часу  (60%)
 *  інакше: ambiguous (кілька кандидатів — вирішує модератор) або none (органічний донат)
 */
class DonationMatcher
{
    public const STATEMENT_FIELDS = ['id', 'time', 'amount', 'comment', 'description', 'balance'];

    public function ingest(Jar $jar, array $item, string $source): ?Donation
    {
        if (isset($item['balance'])) {
            $jar->forceFill(['balance' => max(0, (int) $item['balance']), 'last_synced_at' => now()])->save();
        }
        $amount = (int) ($item['amount'] ?? 0);
        if ($amount <= 0 || empty($item['id'])) return null; // списання з банки нас не цікавлять

        $statementId = (string) $item['id'];
        if ($existing = Donation::where('mono_statement_id', $statementId)->first()) return $existing; // повторна доставка

        return DB::transaction(function () use ($jar, $item, $amount, $statementId, $source) {
            $donation = Donation::create([
                'soldier_id' => $jar->soldier_id,
                'jar_id' => $jar->id,
                'mono_statement_id' => $statementId,
                'amount' => $amount,
                'comment' => Str::limit((string) ($item['comment'] ?? ''), 250, ''),
                'counter_label' => Donation::maskName($item['description'] ?? null),
                // час з monobank — epoch; без явної таймзони Carbon лишається в UTC,
                // а created_at намірів пишеться в app.timezone (Europe/Kyiv) — через це
                // вікно match 45 хв не ловило донати (зсув на 2-3 год). Фікс: одразу в таймзону застосунку.
                'occurred_at' => Carbon::createFromTimestamp((int) ($item['time'] ?? time()), config('app.timezone')),
                'source' => $source,
            ]);
            $this->match($donation);
            $this->applyEffects($donation->refresh());
            return $donation;
        });
    }

    public function match(Donation $d): void
    {
        // 1. Код у коментарі
        if (preg_match('/PZ[\s\-_]?([A-Z0-9]{5})/iu', (string) $d->comment, $m)) {
            $intent = DonationIntent::where('code', strtoupper($m[1]))
                ->where('soldier_id', $d->soldier_id)->whereNull('donation_id')->first();
            if ($intent) {
                $this->link($d, $intent, 'code', 100);
                return;
            }
        }

        $cfg = config('pozyvnyi.intent');
        $base = DonationIntent::where('jar_id', $d->jar_id)
            ->whereNull('donation_id')
            ->whereIn('status', ['created', 'opened', 'expired'])
            ->whereBetween('created_at', [
                $d->occurred_at->copy()->subMinutes($cfg['match_window_before']),
                $d->occurred_at->copy()->addMinutes($cfg['match_window_after']),
            ]);

        // 2. Кодові копійки
        $byTag = (clone $base)->where('suggested_amount', $d->amount)->whereColumn('suggested_amount', '!=', 'expected_amount')->get();
        if ($byTag->count() === 1) {
            $this->link($d, $byTag->first(), 'amount_tag', 90);
            return;
        }

        // 3. Базова сума у часовому вікні
        $byAmount = (clone $base)->where(fn ($q) => $q->where('expected_amount', $d->amount)->orWhere('suggested_amount', $d->amount))->get();
        if ($byAmount->count() === 1) {
            $this->link($d, $byAmount->first(), 'amount_window', 60);
            return;
        }

        if ($byAmount->count() > 1 || $byTag->count() > 1) {
            $d->update([
                'match_method' => 'ambiguous',
                'meta' => ['candidates' => $byTag->merge($byAmount)->map->displayCode()->unique()->values()->all()],
            ]);
        }
    }

    public function link(Donation $d, DonationIntent $i, string $method, int $confidence): void
    {
        $d->update(['intent_id' => $i->id, 'match_method' => $method, 'match_confidence' => $confidence, 'is_public' => true]);
        $i->update(['status' => 'matched', 'donation_id' => $d->id, 'matched_at' => now()]);
    }

    /** Ручне зіставлення з адмінки */
    public function manualMatch(Donation $d, DonationIntent $i): void
    {
        DB::transaction(function () use ($d, $i) {
            $this->unlink($d);
            $this->link($d, $i, 'manual', 100);
            $this->applyEffects($d->refresh());
        });
    }

    public function unlink(Donation $d): void
    {
        if ($d->goal_id) Goal::whereKey($d->goal_id)->where('raised', '>=', $d->amount)->decrement('raised', $d->amount);
        if ($d->intent_id) DonationIntent::whereKey($d->intent_id)->update(['status' => 'expired', 'donation_id' => null, 'matched_at' => null]);
        $d->update(['intent_id' => null, 'goal_id' => null, 'match_method' => 'none', 'match_confidence' => 0, 'is_public' => false]);
    }

    /** Зараховує суму в прогрес збору */
    public function applyEffects(Donation $d): void
    {
        $intent = $d->intent;
        $goal = null;
        if ($intent && $intent->target_type === 'goal') {
            $goal = Goal::find($intent->target_id);
        } elseif (! $intent || $intent->target_type !== 'fun') {
            // органічний донат у банку, до якої прив'язаний рівно один відкритий збір
            $open = Goal::where('jar_id', $d->jar_id)->where('status', 'open')->get();
            if ($open->count() === 1) $goal = $open->first();
        }
        if ($goal) {
            $goal->increment('raised', $d->amount);
            $d->update(['goal_id' => $goal->id]);
        }
    }
}
