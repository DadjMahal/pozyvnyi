<?php
namespace App\Models;

use App\Services\MediaSanitizer;
use App\Services\TrustScoreService;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Cache;

class Soldier extends Model
{
    /** @var list<string> мережі, які зараз показуємо на сайті */
    public const ACTIVE_NETWORKS = ['tt', 'fb'];

    protected $guarded = [];

    protected function casts(): array
    {
        return [
            'full_name' => 'encrypted',
            'trust_parts' => 'array',
            'design' => 'array',
            'followers' => 'array',
            'verified_at' => 'datetime',
            'stream_at' => 'datetime',
        ];
    }

    protected static function booted(): void
    {
        // будь-яка зміна профілю (дизайн, медіа, довіра) скидає кеш публічної сторінки
        static::saved(fn (Soldier $s) => $s->forgetPublic());
        static::created(fn (Soldier $s) => app(TrustScoreService::class)->recalculate($s));
    }

    public function forgetPublic(): void { Cache::forget("public:soldier:{$this->slug}"); }

    /** Публічний URL медіа: avatar | backdrop | cover | share */
    public function mediaUrl(string $kind): ?string
    {
        return MediaSanitizer::url($this->{$kind.'_path'});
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
    public function follows() { return $this->hasMany(Follow::class); }

    public function primaryJar(): ?Jar
    {
        return $this->jars()->where('is_primary', true)->first() ?? $this->jars()->first();
    }

    /** Сторінка публічна одразу; верифікація — добровільна (знак ✓ + довіра). Приховаємо лише відхилені/заблоковані. */
    public function isPublic(): bool { return ! in_array($this->status, ['rejected', 'blocked'], true); }

    /** Активний поручитель: верифікований військовий з останньої верифікації, не сам собі (інакше null) */
    public function activeSponsor(): ?Soldier
    {
        $ver = $this->verifications()->whereNotNull('referrer_soldier_id')
            ->with('referrer:id,slug,callsign,status,trust_parts')->latest('id')->first();
        $r = $ver?->referrer;
        return ($r && $r->status === 'verified' && $r->id !== $this->id) ? $r : null;
    }


    /** @return array<int, string> */
    private function activeNetworks(): array
    {
        /** @var \Illuminate\Database\Eloquent\Collection<int, SocialAccount> $accs */
        $accs = $this->socialAccounts;
        return $accs->pluck('network')
            ->filter(fn ($n) => in_array($n, self::ACTIVE_NETWORKS, true))
            ->values()->all();
    }

    /** Підписники по мережах — з підключених акаунтів (джерело правди); fb — ручне поле */
    public function followersSafe(): array
    {
        $accounts = ($this->relationLoaded('socialAccounts') ? $this->socialAccounts : $this->socialAccounts()->get(['soldier_id', 'network', 'followers']))
            ->pluck('followers', 'network')->all();
        return array_merge(['ig' => 0, 'tt' => 0, 'x' => 0, 'fb' => 0], array_intersect_key($this->followers ?? [], ['fb' => 0]), $accounts);
    }

    /** Анонс стріму, поки він актуальний (до 6 год після початку). null — анонсу немає. */
    public function streamAnnouncement(): ?array
    {
        if (! $this->stream_at || $this->stream_at->lt(now()->subHours(6))) return null;
        return ['title' => $this->stream_title, 'at' => $this->stream_at->toIso8601String(), 'platform' => $this->stream_platform, 'url' => $this->stream_url];
    }

    /** Коротка картка для каталогу */
    public function toCard(): array
    {
        $goal = $this->goals->where('status', 'open')->sortByDesc('is_urgent')->first();
        return [
            'slug' => $this->slug,
            'callsign' => $this->callsign,
            'avatarUrl' => $this->mediaUrl('avatar'),
            'roleTitle' => $this->role_title,
            'front' => $this->front,
            'status' => $this->status,
            'trust' => $this->trust_score,
            'accent' => $this->design['accent'] ?? '',
            'theme' => $this->design['theme'] ?? 'olive',
            'followers' => $this->followersSafe(),
            'networks' => $this->activeNetworks(),
            'reportsCount' => $this->reports_count ?? $this->reports()->where('status', 'published')->count(),
            'goal' => $goal?->toApi(),
        ];
    }

    /** Повна публічна сторінка. $owner=true — для кабінету (включно з прихованим контентом) */
    public function toPublic(?User $viewer = null, bool $owner = false): array
    {
        // на сторінку — 60 найсвіжіших постів (повна кількість — у postsCount)
        $this->loadMissing(['funItems', 'goals', 'links', 'posts' => fn ($q) => $q->limit(60), 'reports.files', 'socialItems' => fn ($q) => $q->withCount('comments'), 'socialAccounts', 'jars', 'monoConnection']);
        $posts = Post::apiBatch($this->posts, $viewer?->id); // лайки, репости, збережене, «мій пост», коментарі — пакетно
        $reportIds = $this->reports->pluck('id');
        $confirmed = $viewer ? ReportConfirmation::where('user_id', $viewer->id)->whereIn('report_id', $reportIds)->pluck('report_id')->all() : [];
        $networks = $this->activeNetworks();

        $supporters = $this->donations()->with('intent.donor:id,name')->where('is_public', true)
            ->latest('occurred_at')->limit(8)->get()
            ->map(fn (Donation $d) => ['name' => $d->publicName(), 'label' => $d->publicLabel(), 'at' => $d->occurred_at?->toIso8601String()]);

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
            'avatarUrl' => $this->mediaUrl('avatar'),
            'backdropUrl' => $this->mediaUrl('backdrop'),
            'coverUrl' => $this->mediaUrl('cover'),
            'shareUrl' => $this->mediaUrl('share'),
            'platformFollowers' => $this->follows()->count(),
            'followingCount' => Follow::where('user_id', $this->user_id)->count(),
            'postsCount' => $this->posts()->count(),
            'sponsor' => ($sp = $this->activeSponsor()) ? ['slug' => $sp->slug, 'callsign' => $sp->callsign] : null,
            'following' => $viewer ? Follow::where('user_id', $viewer->id)->where('soldier_id', $this->id)->exists() : false,
            'stream' => $this->streamAnnouncement(),
            'design' => $this->design ?? self::defaultDesign(),
            'links' => $this->links->map->toApi()->values(),
            'fun' => $this->funItems->map->toApi()->values(),
            'goals' => $this->goals->sortBy([['status', 'desc'], ['is_urgent', 'desc']])->map->toApi()->values(),
            'posts' => $this->posts->map(fn (Post $p) => $posts[$p->id])->values(),
            'social' => $this->socialItems
                ->filter(fn (SocialItem $i) => in_array($i->network, $networks, true) && ($owner || ! $i->is_hidden))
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
