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
    /** Каталог. Типовий перегляд (без пошуку) кешуємо на 30 с — це головна сторінка. */
    public function soldiers(Request $r)
    {
        $q = trim((string) $r->query('q'));
        $filter = in_array($r->query('filter'), ['verified', 'urgent'], true) ? $r->query('filter') : 'all';
        $page = max(1, (int) $r->query('page', 1));
        $build = function () use ($q, $filter) {
            $like = '%'.addcslashes($q, '%_\\').'%';
            $res = Soldier::query()
                // публічні одразу після реєстрації; верифіковані мають знак ✓ і вищу довіру
                ->whereNotIn('status', ['rejected', 'blocked'])
                ->when($q !== '', fn ($w) => $w->where(fn ($x) => $x
                    ->where('callsign', 'like', $like)->orWhere('role_title', 'like', $like)->orWhere('front', 'like', $like)->orWhere('unit_public', 'like', $like)))
                ->when($filter === 'verified', fn ($w) => $w->where('status', 'verified'))
                ->when($filter === 'urgent', fn ($w) => $w->whereHas('goals', fn ($g) => $g->where('status', 'open')->where('is_urgent', true)))
                ->with(['goals' => fn ($g) => $g->where('status', 'open'), 'socialAccounts:id,soldier_id,network,followers'])
                ->withCount(['reports' => fn ($x) => $x->where('status', 'published')])
                ->orderByDesc('trust_score')->orderBy('id')
                ->paginate(24);
            return json_encode(['data' => $res->getCollection()->map->toCard(), 'meta' => ['total' => $res->total(), 'page' => $res->currentPage(), 'last' => $res->lastPage()]], JSON_UNESCAPED_UNICODE);
        };
        return $this->json($q === '' ? Cache::remember("public:soldiers:{$filter}:{$page}", 30, $build) : $build(), 30);
    }

    /** Гостям віддаємо кешований JSON (20 с, скидається при змінах у кабінеті); авторизованим — персональний (лайки, підтвердження). */
    public function soldier(Request $r, string $slug)
    {
        $viewer = $r->user('sanctum');
        if (! $viewer) {
            return $this->json(Cache::remember("public:soldier:{$slug}", 20, function () use ($slug) {
                $s = Soldier::where('slug', $slug)->firstOrFail();
                abort_if(! $s->isPublic(), 404);
                return json_encode($s->toPublic(), JSON_UNESCAPED_UNICODE);
            }), 20);
        }
        $s = Soldier::where('slug', $slug)->firstOrFail();
        $owner = $viewer->id === $s->user_id;
        abort_if(! $s->isPublic() && ! $owner && ! $viewer->isStaff(), 404);
        return $s->toPublic($viewer, $owner);
    }

    private function json(string $json, int $maxAge)
    {
        // Vary: без нього браузер після входу віддавав би з кешу гостьову версію (без «мого» лайка)
        return response($json, 200, ['Content-Type' => 'application/json', 'Cache-Control' => "public, max-age={$maxAge}", 'Vary' => 'Authorization']);
    }

    public function stats()
    {
        return ['banner' => Setting::get('banner', ''), 'version' => substr((string) config('app.sha'), 0, 7)] + Cache::remember('public:stats', 600, function () {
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

    /** Головна «Огляд»: 12 карток у випадковому порядку — верифіковані, терміново потрібні, нові. Добірка живе 60 с (4–5 запитів з ORDER BY RANDOM на кожен візит — задорого). */
    public function featured()
    {
        return $this->json(Cache::remember('public:featured', 60, function () {
        $base = fn () => Soldier::query()
            ->whereNotIn('status', ['rejected', 'blocked'])
            ->with(['goals' => fn ($g) => $g->where('status', 'open'), 'socialAccounts:id,soldier_id,network,followers'])
            ->withCount(['reports' => fn ($x) => $x->where('status', 'published')]);

        $verified = $base()->where('status', 'verified')->inRandomOrder()->limit(5)->get();
        $urgent = $base()->whereHas('goals', fn ($g) => $g->where('status', 'open')->where('is_urgent', true))
            ->whereNotIn('id', $verified->pluck('id'))->inRandomOrder()->limit(4)->get();
        $fresh = $base()->where('status', '!=', 'verified')->whereNotIn('id', $verified->merge($urgent)->pluck('id'))
            ->latest('id')->limit(30)->get()->shuffle()->take(3);

        $picked = $verified->merge($urgent)->merge($fresh)->unique('id')->values();
        $rest = 12 - $picked->count();
        if ($rest > 0) {
            $picked = $picked->merge($base()->whereNotIn('id', $picked->pluck('id'))->inRandomOrder()->limit($rest)->get());
        }
        return json_encode(['data' => $picked->shuffle()->take(12)->values()->map->toCard()->all()], JSON_UNESCAPED_UNICODE);
        }), 60);
    }
}
