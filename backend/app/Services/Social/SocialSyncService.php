<?php
namespace App\Services\Social;

use App\Models\SocialAccount;
use App\Models\SocialItem;
use App\Services\TrustScoreService;
use InvalidArgumentException;

class SocialSyncService
{
    public function __construct(private TrustScoreService $trust) {}

    public function provider(string $network): SocialProvider
    {
        return match ($network) {
            'ig' => app(InstagramProvider::class),
            'tt' => app(TikTokProvider::class),
            'x' => app(XProvider::class),
            'fb' => app(FacebookProvider::class),
            default => throw new InvalidArgumentException('Невідома мережа'),
        };
    }

    public function sync(SocialAccount $a): int
    {
        $p = $this->provider($a->network);
        $profile = $p->profile($a);
        $upd = ['handle' => $profile['handle'], 'last_synced_at' => now()];
        if ($a->network !== 'fb') {
            $upd['followers'] = $profile['followers'];
        }
        $a->update($upd);

        $count = 0;
        foreach ($p->fetchRecent($a) as $item) {
            // зберігаємо прапорці закріплення/приховування, оновлюємо решту
            $model = SocialItem::firstOrNew(['social_account_id' => $a->id, 'external_id' => $item['external_id']]);
            if (! $model->exists && ! $a->auto_import) continue;
            $model->fill($item + ['soldier_id' => $a->soldier_id, 'network' => $a->network])->save();
            $count++;
        }

        $soldier = $a->soldier;
        $soldier->update(['followers' => array_merge($soldier->followersSafe(), [$a->network => $a->followers])]);
        $this->trust->recalculate($soldier);
        return $count;
    }
}
