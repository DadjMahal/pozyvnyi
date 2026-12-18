<?php
namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Donation;
use App\Models\Goal;
use App\Models\Report;
use App\Models\Setting;
use App\Models\Soldier;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;

class PublicController extends Controller
{
    public function soldiers(Request $r)
    {
        $q = mb_substr(trim((string) $r->query('q')), 0, 60);
        $filter = (string) $r->query('filter', 'all');
        $pageNo = max(1, (int) $r->query('page', 1));
        // каталог однаковий для всіх — короткий серверний кеш знімає навантаження з БД
        return Cache::remember('soldiers:list:'.md5("$q|$filter|$pageNo"), 30, fn () => $this->soldiersList($q, $filter));
    }

    private function soldiersList(string $q, string $filter): array
    {
        $page = Soldier::query()
            // публічні одразу після реєстрації; верифіковані мають знак ✓ і вищу довіру
            ->whereNotIn('status', ['rejected', 'blocked'])
            ->when($q !== '', fn ($w) => $w->where(fn ($x) => $x
                ->where('callsign', 'like', "%{$q}%")->orWhere('role_title', 'like', "%{$q}%")->orWhere('front', 'like', "%{$q}%")))
            ->when($filter === 'verified', fn ($w) => $w->where('status', 'verified'))
            ->when($filter === 'urgent', fn ($w) => $w->whereHas('goals', fn ($g) => $g->where('status', 'open')->where('is_urgent', true)))
            ->with(['goals' => fn ($g) => $g->where('status', 'open'), 'socialAccounts'])
            ->withCount(['reports' => fn ($x) => $x->where('status', 'published')])
            ->orderByDesc('trust_score')
            ->paginate(24);

        return ['data' => $page->getCollection()->map->toCard(), 'meta' => ['total' => $page->total(), 'page' => $page->currentPage(), 'last' => $page->lastPage()]];
    }

    public function soldier(Request $r, string $slug)
    {
        $s = Soldier::where('slug', $slug)->firstOrFail();
        $viewer = $r->user('sanctum');
        $owner = $viewer && $viewer->id === $s->user_id;
        abort_if(! $s->isPublic() && ! $owner && ! $viewer?->isStaff(), 404);
        if ($owner) return $s->toPublic($viewer, true);
        // публічна частина кешується до будь-якої зміни (ключ містить updated_at; дочірні моделі «торкаються» солдата)
        $base = Cache::remember("soldier:pub:{$s->id}:".($s->updated_at?->timestamp ?? 0), 600, fn () => $s->toPublic());
        return $viewer ? $s->withViewerFlags($base, $viewer) : $base;
    }

    public function stats()
    {
        return ['banner' => Setting::get('banner', ''), 'version' => substr((string) env('APP_SHA', 'dev'), 0, 7)] + Cache::remember('public:stats', 600, function () {
            $closed = Goal::where('status', 'closed')->count();
            $withReport = Goal::where('status', 'closed')->whereHas('report')->count();
            return [
                'tracked' => (int) Donation::sum('amount'),
                'reports' => Report::where('status', 'published')->count(),
                'reportRate' => $closed ? round($withReport / $closed * 100) : 100,
                'soldiers' => Soldier::where('status', 'verified')->count(),
            ];
        });
    }
}
