<?php
namespace App\Http\Controllers\Api\Me;

use App\Http\Controllers\Controller;
use App\Models\SocialAccount;
use App\Models\SocialItem;
use App\Models\Soldier;
use App\Services\Social\SocialSyncService;
use App\Services\TrustScoreService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Str;

class SocialController extends Controller
{
    public function __construct(private SocialSyncService $sync) {}

    public function index()
    {
        $s = $this->currentSoldier()->load('socialAccounts');
        return [
            'accounts' => $this->activeAccounts($s),
            'items' => $s->socialItems()->latest('published_at')->limit(120)->get()->map->toApi(),
        ];
    }

    /** Повертає URL авторизації соцмережі */
    public function connect(string $network)
    {
        abort_unless(in_array($network, ['ig', 'tt', 'x', 'fb'], true), 404);
        // без ключів застосну соцмережі redirect на зламаний URL — даємо зрозумілу підказку
        /** @var array<string, string|null> $cfg */
        $cfg = (array) match ($network) {
            'ig' => config('services.instagram'),
            'tt' => config('services.tiktok'),
            'fb' => config('services.facebook'),
            default => config('services.x'),
        };
        $key = $cfg['client_id'] ?? $cfg['client_key'] ?? $cfg['app_id'] ?? null;
        $secret = $cfg['client_secret'] ?? $cfg['app_secret'] ?? null;
        abort_if(empty($key) || empty($secret), 422, match ($network) {
            'ig' => 'Instagram не підключено: потрібен Meta-застосунок з use case Instagram (INSTAGRAM_CLIENT_ID/SECRET; для Unified Login також INSTAGRAM_CONFIG_ID).',
            'tt' => 'TikTok не підключено: потрібен застосунок у TikTok for Developers (TIKTOK_CLIENT_KEY/SECRET).',
            'x' => 'X не підключено: потрібен застосунок у X Developer Portal (X_CLIENT_ID/SECRET, redirect '.rtrim(config('app.url'), '/').'/api/social/x/callback).',
            'fb' => 'Facebook не підключено: потрібен застосунок Meta for Developers з use case «Facebook Login» і дозволом user_posts (FACEBOOK_APP_ID/SECRET у backend/.env).',
        });
        $verifier = Str::random(64);
        $state = Crypt::encryptString(json_encode(['sid' => $this->currentSoldier()->id, 'n' => $network, 'v' => $verifier, 't' => time()]));
        $challenge = rtrim(strtr(base64_encode(hash('sha256', $verifier, true)), '+/', '-_'), '=');
        return ['url' => $this->sync->provider($network)->authorizeUrl($state, $this->redirect($network), $challenge)];
    }

    /** Публічний callback від соцмережі: GET /api/social/{network}/callback?code=&state= */
    public function callback(Request $r, string $network, TrustScoreService $trust)
    {
        $front = rtrim(config('pozyvnyi.frontend_url'), '/').'/cabinet?tab=soc';
        try {
            $state = json_decode(Crypt::decryptString((string) $r->query('state')), true);
            abort_if(($state['n'] ?? null) !== $network || time() - ($state['t'] ?? 0) > 900, 400);
            $soldier = Soldier::findOrFail($state['sid']);
            $t = $this->sync->provider($network)->exchange((string) $r->query('code'), $this->redirect($network), $state['v']);
            $account = SocialAccount::updateOrCreate(['soldier_id' => $soldier->id, 'network' => $network], [
                'external_id' => $t['external_id'], 'handle' => $t['handle'], 'followers' => $t['followers'],
                'access_token' => $t['access_token'], 'refresh_token' => $t['refresh_token'],
                'token_expires_at' => $t['expires_in'] ? now()->addSeconds($t['expires_in']) : null,
            ]);
            $this->sync->sync($account);
            $trust->recalculate($soldier);
            return redirect($front.'&connected='.$network);
        } catch (\Throwable $e) {
            report($e);
            return redirect($front.'&error='.$network);
        }
    }

    public function syncNow(string $network)
    {
        $a = $this->account($network);
        abort_if($a->last_synced_at && $a->last_synced_at->gt(now()->subMinutes(5)), 429, 'Синхронізація не частіше ніж раз на 5 хвилин');
        return ['imported' => $this->sync->sync($a)];
    }

    public function updateAccount(Request $r, string $network, TrustScoreService $trust)
    {
        $a = $this->account($network);
        /** @var array<string, mixed> $d */
        $d = (array) $r->validate([
            'auto_import' => 'sometimes|boolean',
            'followers' => 'sometimes|integer|min:0|max:100000000',
        ]);
        $auto = $d['auto_import'] ?? null;
        if (is_bool($auto)) {
            $a->update(['auto_import' => $auto]);
        }
        // Meta не віддає кількість підписників особистого профілю — даємо вписати вручну (лише Facebook)
        $fol = $d['followers'] ?? null;
        if ($network === 'fb' && (is_int($fol) || is_string($fol))) {
            $value = (int) $fol;
            $a->update(['followers' => $value]);
            $soldier = $this->currentSoldier();
            $soldier->update(['followers' => array_merge($soldier->followersSafe(), ['fb' => $value])]);
            $trust->recalculate($soldier);
        }
        return $a->toApi();
    }

    public function updateItem(Request $r, SocialItem $item)
    {
        abort_if($item->soldier_id !== $this->currentSoldier()->id, 404);
        $d = $r->validate(['pinned' => 'sometimes|boolean', 'hidden' => 'sometimes|boolean']);
        $item->update(array_filter(['is_pinned' => $d['pinned'] ?? null, 'is_hidden' => $d['hidden'] ?? null], fn ($v) => $v !== null));
        return $item->toApi();
    }

    public function disconnect(string $network, TrustScoreService $trust)
    {
        $s = $this->currentSoldier();
        $this->account($network)->delete(); // публікації видаляються каскадно
        $s->update(['followers' => array_merge($s->followersSafe(), [$network => 0])]);
        $trust->recalculate($s);
        return response()->noContent();
    }


    /** @return array<int, mixed> */
    private function activeAccounts(Soldier $s): array
    {
        /** @var \Illuminate\Database\Eloquent\Collection<int, SocialAccount> $accs */
        $accs = $s->socialAccounts;
        return $accs->filter(fn (SocialAccount $a) => in_array($a->network, Soldier::ACTIVE_NETWORKS, true))
            ->map(fn (SocialAccount $a) => $a->toApi())->values()->all();
    }

    private function account(string $network): SocialAccount
    {
        return $this->currentSoldier()->socialAccounts()->where('network', $network)->firstOrFail();
    }

    private function redirect(string $network): string
    {
        return rtrim(config('app.url'), '/')."/api/social/{$network}/callback";
    }
}
