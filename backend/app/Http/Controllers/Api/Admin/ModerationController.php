<?php
namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\Complaint;
use App\Models\Report;
use App\Models\Soldier;
use App\Services\TrustScoreService;
use Illuminate\Http\Request;

class ModerationController extends Controller
{
    public function reports(Request $r)
    {
        return Report::with(['soldier:id,slug,callsign', 'files', 'goal:id,title,target,raised'])
            ->when($r->query('status'), fn ($q, $s) => $q->where('status', $s))
            ->latest('published_at')->paginate(30)
            ->through(fn (Report $rep) => $rep->toApi() + ['soldier' => $rep->soldier, 'goal' => $rep->goal, 'files' => $rep->files->map->toApi()]);
    }

    public function updateReport(Request $r, Report $report, TrustScoreService $trust)
    {
        $d = $r->validate(['status' => 'required|in:published,flagged,hidden', 'note' => 'nullable|string|max:1000']);
        $report->update(['status' => $d['status']]);
        $trust->recalculate($report->soldier);
        AuditLog::record($r->user(), 'report.status', $report, $d);
        return ['ok' => true];
    }

    public function complaints(Request $r)
    {
        return Complaint::with('reporter:id,name', 'resolver:id,name')
            ->where('status', $r->query('status', 'open'))->latest()->paginate(30)
            ->through(function (Complaint $c) {
                $target = match ($c->target_type) {
                    'soldier' => Soldier::find($c->target_id)?->only(['id', 'slug', 'callsign']),
                    'report' => Report::find($c->target_id)?->only(['id', 'title', 'soldier_id']),
                    default => ['id' => $c->target_id],
                };
                return $c->toArray() + ['target' => $target];
            });
    }

    public function resolveComplaint(Request $r, Complaint $complaint, TrustScoreService $trust)
    {
        $d = $r->validate(['status' => 'required|in:upheld,rejected', 'resolution' => 'required|string|max:2000']);
        $complaint->update($d + ['resolver_id' => $r->user()->id, 'resolved_at' => now()]);
        $soldierId = $complaint->target_type === 'soldier' ? $complaint->target_id : ($complaint->target_type === 'report' ? Report::find($complaint->target_id)?->soldier_id : null);
        if ($soldierId && ($s = Soldier::find($soldierId))) $trust->recalculate($s);
        AuditLog::record($r->user(), 'complaint.resolved', $complaint, $d);
        return ['ok' => true];
    }
}
