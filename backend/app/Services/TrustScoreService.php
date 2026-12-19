<?php
namespace App\Services;

use App\Models\Complaint;
use App\Models\Soldier;

/**
 * Рейтинг довіри 0–100.
 * Базові критерії разом дають 100 — досяжні без поручителя:
 *  v  — верифікація: 25 (заявка на розгляді — 8)
 *  r  — звітність: 35 (збори із чеками; прострочений звіт знижує)
 *  s  — швидкість звітів: 10 (звіт протягом дедлайну після закриття збору)
 *  c  — спільнота: 20 (підтвердження донатерів; підтверджені скарги знижують)
 *  so — соцмережі: 10 (підключені акаунти і аудиторія)
 * ref — бонус поручителя: +5…+10 (верифікований військовий, який запросив); сума не більша за 100.
 */
class TrustScoreService
{
    public const EMPTY = ['v' => 0, 'ref' => 0, 'r' => 0, 's' => 0, 'c' => 0, 'so' => 0];

    public function recalculate(Soldier $s): Soldier
    {
        $v = match ($s->status) { 'verified' => 25, 'pending' => 8, default => 0 };

        // бонус поручителя: база поручителя без його власного «ref» (ланцюжки не роздувають)
        $ref = $s->activeSponsor();
        $refPts = 0;
        if ($ref) {
            $base = array_sum(array_diff_key($ref->trust_parts ?? [], ['ref' => 0]));
            $refPts = 5 + min(5, intdiv((int) $base, 18));
        }

        $closed = $s->goals()->where('status', 'closed')->get();
        $reports = $s->reports()->where('status', 'published')->withCount(['files as receipts_count' => fn ($q) => $q->where('kind', 'receipt')])->get();
        $deadline = (int) config('pozyvnyi.trust.report_deadline_days');

        $withReceipts = 0; $onTime = 0;
        foreach ($closed as $g) {
            $rep = $reports->firstWhere('goal_id', $g->id);
            if ($rep && $rep->receipts_count > 0) $withReceipts++;
            if ($rep && $g->closed_at && $rep->published_at && abs($rep->published_at->diffInDays($g->closed_at)) <= $deadline) $onTime++;
        }
        $r = $closed->count() ? (int) round(35 * $withReceipts / $closed->count()) : ($reports->count() ? 23 : 0);
        $sp = $closed->count() ? (int) round(10 * $onTime / $closed->count()) : 0;

        // прострочені звіти: закриті збори без звіту понад дедлайн — штраф
        $overdue = $closed->filter(fn ($g) => ! $reports->firstWhere('goal_id', $g->id) && $g->closed_at && $g->closed_at->lt(now()->subDays($deadline)))->count();
        $r = max(0, $r - $overdue * 8);

        $conf = (int) $reports->sum('confirmations_count');
        $upheld = Complaint::where('target_type', 'soldier')->where('target_id', $s->id)->where('status', 'upheld')->count();
        $c = max(0, min(20, 7 + (int) floor(log10(1 + $conf) * 5) - $upheld * 6));

        $accounts = $s->socialAccounts()->get();
        $so = min(10, $accounts->count() * 3 + ($accounts->sum('followers') > 10000 ? 1 : 0));

        $parts = ['v' => $v, 'ref' => $refPts, 'r' => $r, 's' => $sp, 'c' => $c, 'so' => $so];
        $s->update(['trust_parts' => $parts, 'trust_score' => min(100, array_sum($parts))]); // бонус поручителя не виводить за 100
        return $s;
    }
}
