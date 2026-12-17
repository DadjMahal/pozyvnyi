<?php
namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\Complaint;
use App\Models\Donation;
use App\Models\DonationIntent;
use App\Models\MonoConnection;
use App\Models\Setting;
use App\Models\Soldier;
use App\Models\User;
use App\Models\Verification;
use App\Services\TrustScoreService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class AdminController extends Controller
{
    public function dashboard()
    {
        $since = now()->subDays(13)->startOfDay();
        $daily = Donation::where('occurred_at', '>=', $since)->get(['amount', 'intent_id', 'occurred_at'])
            ->groupBy(fn ($d) => $d->occurred_at->format('Y-m-d'));
        $series = collect(range(13, 0))->map(function ($i) use ($daily) {
            $day = now()->subDays($i)->format('Y-m-d');
            $rows = $daily->get($day, collect());
            return ['day' => $day, 'matched' => (int) $rows->whereNotNull('intent_id')->sum('amount'), 'organic' => (int) $rows->whereNull('intent_id')->sum('amount')];
        });
        $week = DonationIntent::where('created_at', '>=', now()->subDays(7));
        $intents7 = (clone $week)->count();
        $matched7 = (clone $week)->where('status', 'matched')->count();

        return [
            'soldiers' => Soldier::selectRaw('status, count(*) c')->groupBy('status')->pluck('c', 'status'),
            'pendingVerifications' => Verification::where('status', 'pending')->count(),
            'donations7d' => ['count' => Donation::where('occurred_at', '>=', now()->subDays(7))->count(), 'sum' => (int) Donation::where('occurred_at', '>=', now()->subDays(7))->sum('amount')],
            'intents7d' => $intents7,
            'conversion7d' => $intents7 ? round($matched7 / $intents7 * 100, 1) : 0,
            'unmatched' => Donation::whereIn('match_method', ['ambiguous'])->count(),
            'openComplaints' => Complaint::where('status', 'open')->count(),
            'brokenConnections' => MonoConnection::where('webhook_status', 'error')->orWhere(fn ($q) => $q->where('driver', 'personal')->where('last_event_at', '<', now()->subDays(14)))->count(),
            'series' => $series,
        ];
    }

    // ---- верифікації ----
    public function verifications(Request $r)
    {
        return Verification::with(['soldier.user:id,name,email,phone', 'referrer:id,slug,callsign,trust_score'])
            ->where('status', $r->query('status', 'pending'))->latest()->paginate(30)
            ->through(fn (Verification $v) => $v->toApi() + [
                'soldier' => ['id' => $v->soldier->id, 'slug' => $v->soldier->slug, 'callsign' => $v->soldier->callsign,
                    'fullName' => $v->soldier->full_name, 'roleTitle' => $v->soldier->role_title, 'front' => $v->soldier->front,
                    'user' => $v->soldier->user?->only(['name', 'email', 'phone'])],
            ]);
    }

    public function verificationFile(Verification $verification, string $kind)
    {
        $path = $kind === 'selfie' ? $verification->selfie_path : $verification->document_path;
        abort_if(! $path || ! Storage::disk('local')->exists($path), 404, 'Файл видалено або не знайдено');
        AuditLog::record(request()->user(), 'verification.file_viewed', $verification, ['kind' => $kind]);
        return Storage::disk('local')->response($path);
    }

    public function approve(Request $r, Verification $verification, TrustScoreService $trust)
    {
        abort_if($verification->status !== 'pending', 422, 'Заявку вже розглянуто');
        $verification->update(['status' => 'approved', 'reviewer_id' => $r->user()->id, 'reviewed_at' => now(), 'review_note' => $r->input('note')]);
        $s = $verification->soldier;
        $s->update(['status' => 'verified', 'verified_at' => now(), 'ref_code' => $s->ref_code ?? strtoupper(Str::random(8))]);
        $trust->recalculate($s);
        AuditLog::record($r->user(), 'verification.approved', $verification);
        return ['ok' => true];
    }

    public function reject(Request $r, Verification $verification, TrustScoreService $trust)
    {
        $note = $r->validate(['note' => 'required|string|max:1000'])['note'];
        $verification->update(['status' => 'rejected', 'reviewer_id' => $r->user()->id, 'reviewed_at' => now(), 'review_note' => $note]);
        $verification->soldier->update(['status' => 'rejected']);
        $trust->recalculate($verification->soldier);
        AuditLog::record($r->user(), 'verification.rejected', $verification, ['note' => $note]);
        return ['ok' => true];
    }

    // ---- військові ----
    public function soldiers(Request $r)
    {
        $q = trim((string) $r->query('q'));
        return Soldier::with('user:id,name,email,phone', 'monoConnection')
            ->when($q !== '', fn ($w) => $w->where(fn ($x) => $x->where('callsign', 'like', "%{$q}%")->orWhere('slug', 'like', "%{$q}%")))
            ->when($r->query('status'), fn ($w, $st) => $w->where('status', $st))
            ->withSum('donations', 'amount')->withCount('donations')
            ->latest()->paginate(30)
            ->through(fn (Soldier $s) => [
                'id' => $s->id, 'slug' => $s->slug, 'callsign' => $s->callsign, 'status' => $s->status, 'trust' => $s->trust_score,
                'user' => $s->user?->only(['name', 'email', 'phone']), 'tracking' => $s->monoConnection?->driver ?? 'none',
                'webhook' => $s->monoConnection?->webhook_status, 'donations' => $s->donations_count, 'sum' => (int) $s->donations_sum_amount,
                'createdAt' => $s->created_at,
            ]);
    }

    public function soldier(Soldier $soldier)
    {
        $soldier->load(['user', 'verifications.reviewer:id,name', 'monoConnection.jars']);
        return [
            'profile' => $soldier->toPublic(null, true),
            'fullName' => $soldier->full_name,
            'user' => $soldier->user?->only(['id', 'name', 'email', 'phone', 'is_blocked']),
            'verifications' => $soldier->verifications->map->toApi(),
            'monobank' => $soldier->monoConnection?->toApi(),
            'donations' => $soldier->donations()->with('intent')->latest('occurred_at')->limit(30)->get()->map->toApi(),
            'complaints' => Complaint::where('target_type', 'soldier')->where('target_id', $soldier->id)->latest()->get(),
        ];
    }

    public function updateSoldier(Request $r, Soldier $soldier, TrustScoreService $trust)
    {
        $d = $r->validate(['status' => 'required|in:verified,pending,rejected,blocked', 'note' => 'nullable|string|max:1000']);
        $old = $soldier->status;
        $soldier->update(['status' => $d['status']]);
        $soldier->user?->update(['is_blocked' => $d['status'] === 'blocked']);
        if ($d['status'] === 'blocked') $soldier->user?->tokens()->delete();
        $trust->recalculate($soldier);
        AuditLog::record($r->user(), 'soldier.status', $soldier, ['from' => $old, 'to' => $d['status'], 'note' => $d['note'] ?? null]);
        return ['ok' => true];
    }

    public function recalcTrust(Soldier $soldier, TrustScoreService $trust)
    {
        return $trust->recalculate($soldier)->only(['trust_score', 'trust_parts']);
    }

    // ---- користувачі (лише admin) ----
    public function users(Request $r)
    {
        $q = trim((string) $r->query('q'));
        return User::when($q !== '', fn ($w) => $w->where(fn ($x) => $x->where('name', 'like', "%{$q}%")->orWhere('email', 'like', "%{$q}%")->orWhere('phone', 'like', "%{$q}%")))
            ->when($r->query('role'), fn ($w, $role) => $w->where('role', $role))
            ->latest()->paginate(50)->through(fn ($u) => $u->only(['id', 'name', 'email', 'phone', 'role', 'is_blocked', 'created_at']));
    }

    public function updateUser(Request $r, User $user)
    {
        $d = $r->validate(['role' => 'sometimes|in:donor,soldier,moderator,admin', 'is_blocked' => 'sometimes|boolean']);
        abort_if($user->id === $r->user()->id, 422, 'Не можна змінювати власну роль');
        $user->update($d);
        if (! empty($d['is_blocked'])) $user->tokens()->delete();
        AuditLog::record($r->user(), 'user.updated', $user, $d);
        return $user->only(['id', 'role', 'is_blocked']);
    }

    public function audit(Request $r)
    {
        return AuditLog::with('actor:id,name')->when($r->query('action'), fn ($w, $a) => $w->where('action', 'like', "{$a}%"))
            ->latest('id')->paginate(50);
    }

    public function settings()
    {
        return [
            'kopeck_tagging' => Setting::get('kopeck_tagging', config('pozyvnyi.intent.kopeck_tagging')),
            'intent_ttl_minutes' => Setting::get('intent_ttl_minutes', config('pozyvnyi.intent.ttl_minutes')),
            'banner' => Setting::get('banner', ''),
            'registration_open' => Setting::get('registration_open', true),
            'site_title' => Setting::get('site_title', 'ПОЗИВНИЙ — донати військовим напряму'),
            'site_desc' => Setting::get('site_desc', 'Сторінки військових із банками monobank: контент, звіти, чат. Гроші йдуть напряму, кожна гривня — зі звітом.'),
            'site_og' => Setting::get('site_og', ''),
        ];
    }

    public function saveSettings(Request $r)
    {
        $d = $r->validate([
            'kopeck_tagging' => 'required|boolean', 'intent_ttl_minutes' => 'required|integer|min:10|max:240',
            'banner' => 'nullable|string|max:300', 'registration_open' => 'required|boolean',
            'site_title' => 'nullable|string|max:120', 'site_desc' => 'nullable|string|max:400',
            'site_og' => 'nullable|url|max:500',
        ]);
        foreach ($d as $k => $v) Setting::put($k, $v);
        AuditLog::record($r->user(), 'settings.updated', null, $d);
        return $this->settings();
    }
}
