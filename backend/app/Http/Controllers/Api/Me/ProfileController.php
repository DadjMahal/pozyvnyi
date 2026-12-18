<?php
namespace App\Http\Controllers\Api\Me;

use App\Http\Controllers\Controller;
use App\Models\Donation;
use App\Models\Soldier;
use App\Models\Verification;
use App\Services\MediaSanitizer;
use App\Services\TrustScoreService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;

class ProfileController extends Controller
{
    public function show(Request $r)
    {
        $s = $this->currentSoldier()->load(['latestVerification', 'monoConnection.jars', 'socialAccounts']);
        return $s->toPublic($r->user(), true) + [
            'verification' => $s->latestVerification?->toApi(),
            'monobank' => $s->monoConnection?->toApi(),
            'socialAccounts' => $s->socialAccounts->map->toApi()->values(),
            'jars' => $s->jars->map->toApi()->values(),
            'refCode' => $s->ref_code,
        ];
    }

    public function update(Request $r)
    {
        $data = $r->validate([
            'bio' => 'nullable|string|max:500',
            'role_title' => 'nullable|string|max:80',
            'unit_public' => 'nullable|string|max:80',
            'front' => 'nullable|string|max:80',
            'callsign' => 'nullable|string|min:2|max:40',
        ]);
        $this->currentSoldier()->update(array_filter($data, fn ($v) => $v !== null));
        return response()->noContent();
    }

    public function design(Request $r)
    {
        $d = config('pozyvnyi.design');
        $data = $r->validate([
            'theme' => ['required', Rule::in($d['themes'])],
            'accent' => ['nullable', 'regex:/^#[0-9a-fA-F]{6}$/'],
            'bg' => ['required', Rule::in($d['bgs'])],
            'font' => ['required', Rule::in($d['fonts'])],
            'shape' => ['required', Rule::in($d['shapes'])],
            'blocks' => 'required|array',
            'blocks.*.id' => ['required', Rule::in($d['blocks'])],
            'blocks.*.on' => 'required|boolean',
        ]);
        // гарантуємо повний і унікальний набір блоків
        $seen = []; $blocks = [];
        foreach ($data['blocks'] as $b) {
            if (isset($seen[$b['id']])) continue;
            $seen[$b['id']] = true; $blocks[] = ['id' => $b['id'], 'on' => (bool) $b['on']];
        }
        foreach ($d['blocks'] as $id) if (! isset($seen[$id])) $blocks[] = ['id' => $id, 'on' => false];
        $data['blocks'] = $blocks;
        $data['accent'] = $data['accent'] ?? '';
        $this->currentSoldier()->update(['design' => $data]);
        return $data;
    }

    public function verification()
    {
        return $this->currentSoldier()->latestVerification?->toApi();
    }

    /** Аватарка (1:1), підложка аватарки (1:1) та обкладинка сторінки (4:1). Кроп робить клієнт на канвасі. */
    public function uploadMedia(Request $r, string $kind)
    {
        abort_unless(in_array($kind, ['avatar', 'backdrop', 'cover', 'share'], true), 404);
        $data = $r->validate([
            'file' => 'required|image|mimes:jpeg,png,webp|max:4096',
        ]);
        $s = $this->currentSoldier();
        $col = $kind.'_path';
        // приберемо попередній файл
        if ($old = $s->$col) Storage::disk('public')->delete($old);
        $path = app(MediaSanitizer::class)->clean($data['file'], "media/{$s->id}");
        $s->update([$col => $path]);
        return response()->json(['url' => Storage::disk('public')->url($path), 'kind' => $kind], 201);
    }

    public function deleteMedia(string $kind)
    {
        abort_unless(in_array($kind, ['avatar', 'backdrop', 'cover', 'share'], true), 404);
        $s = $this->currentSoldier();
        $col = $kind.'_path';
        if ($old = $s->$col) { Storage::disk('public')->delete($old); $s->update([$col => null]); }
        return response()->noContent();
    }

    public function submitVerification(Request $r, TrustScoreService $trust)
    {
        $s = $this->currentSoldier();
        abort_if(in_array($s->status, ['pending', 'verified', 'blocked'], true), 422, 'Заявка вже подана або профіль верифіковано');
        // Спрощена верифікація: селфі у військовій формі, без ПІБ і документів.
        $data = $r->validate([
            'callsign' => 'required|string|min:2|max:40',
            'role_title' => 'nullable|string|max:80',
            'front' => 'nullable|string|max:80',
            'selfie' => 'required|image|max:10240',
            'referrer_code' => 'nullable|string|max:12',
        ]);
        $referrer = ! empty($data['referrer_code'])
            ? Soldier::where('ref_code', strtoupper($data['referrer_code']))->where('status', 'verified')->first()
            : null;

        $dir = "verifications/{$s->id}";
        Verification::create([
            'soldier_id' => $s->id,
            'selfie_path' => $r->file('selfie')->store($dir, 'local'),
            'referrer_soldier_id' => $referrer?->id,
        ]);
        $s->update([
            'callsign' => $data['callsign'],
            'role_title' => $data['role_title'] ?? null, 'front' => $data['front'] ?? 'Не вказано',
            'status' => 'pending',
        ]);
        $trust->recalculate($s);
        return response()->json(['status' => 'pending'], 201);
    }

    public function donations(Request $r)
    {
        $s = $this->currentSoldier();
        $page = Donation::where('soldier_id', $s->id)->with(['intent', 'goal', 'jar'])->latest('occurred_at')->paginate(50);
        return ['data' => $page->getCollection()->map->toApi(), 'meta' => ['total' => $page->total(), 'page' => $page->currentPage(), 'last' => $page->lastPage()]];
    }

    public function stats()
    {
        $s = $this->currentSoldier();
        $deadline = config('pozyvnyi.trust.report_deadline_days');
        $q = Donation::where('soldier_id', $s->id);
        return [
            'total' => (int) (clone $q)->sum('amount'),
            'month' => (int) (clone $q)->where('occurred_at', '>=', now()->startOfMonth())->sum('amount'),
            'viaSite' => (int) (clone $q)->whereNotNull('intent_id')->sum('amount'),
            'donors' => (clone $q)->count(),
            'trust' => $s->trust_score,
            'trustParts' => $s->trust_parts,
            'followers' => array_sum($s->followersSafe()),
            'alerts' => $s->goals()->where('status', 'closed')->whereDoesntHave('report')->get()
                ->map(fn ($g) => ['goalId' => $g->id, 'title' => $g->title, 'daysLeft' => max(0, $deadline - (int) $g->closed_at?->diffInDays(now()))]),
        ];
    }
}
