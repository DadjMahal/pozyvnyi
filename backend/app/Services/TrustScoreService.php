<?php
namespace App\Services;

use App\Models\Complaint;
use App\Models\Soldier;

/**
 * Рейтинг довіри 0–100:
 *  v  — верифікація (30), r — звітність (30), s — швидкість звітів (15),
 *  c  — спільнота (15), so — соцмережі (10)
 */
class TrustScoreService
{
    public const EMPTY = ['v' => 0, 'r' => 0, 's' => 0, 'c' => 0, 'so' => 0];

    public function recalculate(Soldier $s): Soldier
    {
        $v = match ($s->status) { 'verified' => 30, 'pending' => 10, default => 0 };

        $closed = $s->goals()->where('status', 'closed')->get();
        $reports = $s->reports()->where('status', 'published')->withCount(['files as receipts_count' => fn ($q) => $q->where('kind', 'receipt')])->get();
        $deadline = (int) config('pozyvnyi.trust.report_deadline_days');

        $withReceipts = 0; $onTime = 0;
        foreach ($closed as $g) {
            $rep = $reports->firstWhere('goal_id', $g->id);
            if ($rep && $rep->receipts_count > 0) $withReceipts++;
            if ($rep && $g->closed_at && $rep->published_at && abs($rep->published_at->diffInDays($g->closed_at)) <= $deadline) $onTime++;
        }
        $r = $closed->count() ? (int) round(30 * $withReceipts / $closed->count()) : ($reports->count() ? 20 : 0);
        $sp = $closed->count() ? (int) round(15 * $onTime / $closed->count()) : 0;

        // Прострочені звіти: закриті збори без звіту понад дедлайн — штраф
        $overdue = $closed->filter(fn ($g) => ! $reports->firstWhere('goal_id', $g->id) && $g->closed_at && $g->closed_at->lt(now()->subDays($deadline)))->count();
        $r = max(0, $r - $overdue * 8);

        $conf = (int) $reports->sum('confirmations_count');
        $upheld = Complaint::where('target_type', 'soldier')->where('target_id', $s->id)->where('status', 'upheld')->count();
        $c = max(0, min(15, 5 + (int) floor(log10(1 + $conf) * 4) - $upheld * 5));

        $accounts = $s->socialAccounts()->get();
        $so = min(10, $accounts->count() * 3 + ($accounts->sum('followers') > 10000 ? 1 : 0));

        $parts = ['v' => $v, 'r' => $r, 's' => $sp, 'c' => $c, 'so' => $so];
        $s->update(['trust_parts' => $parts, 'trust_score' => array_sum($parts)]);
        return $s;
    }
}
