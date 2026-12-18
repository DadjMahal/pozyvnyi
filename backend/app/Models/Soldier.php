<?php
namespace App\Models;

use App\Services\TrustScoreService;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Storage;

class Soldier extends Model
{
    protected $guarded = [];

    protected function casts(): array
    {
        return [
            'full_name' => 'encrypted',
            'trust_parts' => 'array',
            'design' => 'array',
            'followers' => 'array',
            'verified_at' => 'datetime',
        ];
    }

    public static function defaultDesign(): array
    {
        return [
            'theme' => 'olive', 'accent' => '', 'bg' => 'grid', 'font' => 'modern', 'shape' => 'square',
            'blocks' => array_map(fn ($id) => ['id' => $id, 'on' => ! in_array($id, ['ig', 'x'], true)], config('pozyvnyi.design.blocks')),
        ];
    }

    public function user() { return $this->belongsTo(User::class); }
    public function verifications() { return $this->hasMany(Verification::class); }
    public function latestVerification() { return $this->hasOne(Verification::class)->latestOfMany(); }
    public function monoConnection() { return $this->hasOne(MonoConnection::class); }
    public function jars() { return $this->hasMany(Jar::class); }
    public function funItems() { return $this->hasMany(FunItem::class)->orderBy('sort')->orderBy('id'); }
    public function goals() { return $this->hasMany(Goal::class); }
    public function links() { return $this->hasMany(Link::class)->orderBy('sort')->orderBy('id'); }
    public function posts() { return $this->hasMany(Post::class)->latest(); }
    public function reports() { return $this->hasMany(Report::class)->latest('published_at'); }
    public function socialAccounts() { return $this->hasMany(SocialAccount::class); }
    public function socialItems() { return $this->hasMany(SocialItem::class); }
    public function donations() { return $this->hasMany(Donation::class); }
    public function intents() { return $this->hasMany(DonationIntent::class); }
    public function threads() { return $this->hasMany(ChatThread::class); }

    public function primaryJar(): ?Jar
    {
        return $this->jars()->where('is_primary', true)->first() ?? $this->jars()->first();
    }

    /** Сторінка публічна одразу; верифікація — добровільна (знак ✓ + довіра). Приховаємо лише відхилені/заблоковані. */
    public function isPublic(): bool { return ! in_array($this->status, ['rejected', 'blocked'], true); }

    public function followersSafe(): array { return array_merge(['ig' => 0, 'tt' => 0, 'x' => 0, 'fb' => 0], $this->followers ?? []); }

    /** Коротка картка для каталогу */
    public function toCard(): array
    {
        $goal = $this->goals->where('status', 'open')->sortByDesc('is_urgent')->first();
        return [
            'slug' => $this->slug,
            'callsign' => $this->callsign,
            'avatarUrl' => $this->avatar_path ? Storage::disk('public')->url($this->avatar_path) : null,
            'roleTitle' => $this->role_title,
            'front' => $this->front,
            'status' => $this->status,
            'trust' => $this->trust_score,
            'accent' => $this->design['accent'] ?? '',
            'theme' => $this->design['theme'] ?? 'olive',
            'followers' => $this->followersSafe(),
            'networks' => $this->socialAccounts->pluck('network')->values(),
            'reportsCount' => $this->reports_count ?? $this->reports()->count(),
            'goal' => $goal?->toApi(),
        ];
    }

    /** Накладає персональні прапорці (лайкнув / підтвердив) на кешовану публічну сторінку */
    public function withViewerFlags(array $page, User $viewer): array
    {
        $postIds = collect($page['posts'])->pluck('id');
        $reportIds = collect($page['reports'])->pluck('id');
        $liked = PostLike::where('user_id', $viewer->id)->whereIn('post_id', $postIds)->pluck('post_id')->flip();
        $confirmed = ReportConfirmation::where('user_id', $viewer->id)->whereIn('report_id', $reportIds)->pluck('report_id')->flip();
        $page['posts'] = collect($page['posts'])->map(fn ($p) => ['liked' => $liked->has($p['id'])] + $p)->values();
        $page['reports'] = collect($page['reports'])->map(fn ($r) => ['confirmed' => $confirmed->has($r['id'])] + $r)->values();
        return $page;
    }

    /** Повна публічна сторінка. $owner=true — для кабінету (включно з прихованим контентом) */
    public function toPublic(?User $viewer = null, bool $owner = false): array
    {
        $this->loadMissing([
            'funItems', 'goals', 'links', 'reports.files', 'socialAccounts', 'jars', 'monoConnection',
            // стрічка: останні 30 постів і 60 публікацій соцмереж — сторінка не росте безмежно
            'posts' => fn ($q) => $q->limit(30),
            'socialItems' => fn ($q) => $q->latest('published_at')->limit(60),
        ]);
        $postIds = $this->posts->pluck('id');
        $reportIds = $this->reports->pluck('id');
        $liked = $viewer ? PostLike::where('user_id', $viewer->id)->whereIn('post_id', $postIds)->pluck('post_id')->all() : [];
        $confirmed = $viewer ? ReportConfirmation::where('user_id', $viewer->id)->whereIn('report_id', $reportIds)->pluck('report_id')->all() : [];
        $networks = $this->socialAccounts->pluck('network')->all();

        $supporters = $this->donations()->with('intent.donor:id,name')->where('is_public', true)
            ->latest('occurred_at')->limit(8)->get()
            ->map(fn (Donation $d) => ['name' => $d->publicName(), 'label' => $d->publicLabel()])->values()->all();

        return [
            'id' => $this->id,
            'slug' => $this->slug,
            'callsign' => $this->callsign,
            'roleTitle' => $this->role_title,
            'unit' => $this->unit_public,
            'front' => $this->front,
            'bio' => $this->bio,
            'status' => $this->status,
            'since' => $this->created_at?->format('m.Y'),
            'trust' => [
                'score' => $this->trust_score,
                'parts' => $this->trust_parts ?? TrustScoreService::EMPTY,
                'reports' => $this->reports->where('status', 'published')->count(),
                'confirmations' => (int) $this->reports->sum('confirmations_count'),
            ],
            'followers' => $this->followersSafe(),
            'avatarUrl' => $this->avatar_path ? Storage::disk('public')->url($this->avatar_path) : null,
            'backdropUrl' => $this->backdrop_path ? Storage::disk('public')->url($this->backdrop_path) : null,
            'coverUrl' => $this->cover_path ? Storage::disk('public')->url($this->cover_path) : null,
            'shareUrl' => $this->share_path ? Storage::disk('public')->url($this->share_path) : null,
            'design' => $this->design ?? self::defaultDesign(),
            'links' => $this->links->map->toApi()->values(),
            'fun' => $this->funItems->map->toApi()->values(),
            'goals' => $this->goals->sortBy([['status', 'desc'], ['is_urgent', 'desc']])->map->toApi()->values(),
            'posts' => $this->posts->map(fn (Post $p) => $p->toApi(in_array($p->id, $liked, true)))->values(),
            'social' => $this->socialItems
                ->filter(fn (SocialItem $i) => $owner || (! $i->is_hidden && in_array($i->network, $networks, true)))
                ->sortByDesc('published_at')->map->toApi()->values(),
            'reports' => $this->reports
                ->filter(fn (Report $r) => $owner || $r->status === 'published')
                ->map(fn (Report $r) => $r->toApi(in_array($r->id, $confirmed, true)))->values(),
            'supporters' => $supporters,
            'donate' => [
                'enabled' => $this->jars->isNotEmpty(),
                'tracking' => $this->monoConnection?->driver ?? 'none',
            ],
        ];
    }
}
