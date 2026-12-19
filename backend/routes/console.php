<?php

use App\Models\DonationIntent;
use App\Models\Jar;
use App\Models\SocialAccount;
use App\Models\Soldier;
use App\Models\Verification;
use App\Services\Donations\DonationMatcher;
use App\Services\Monobank\MonobankClient;
use App\Services\Social\SocialSyncService;
use App\Services\TrustScoreService;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schedule;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

/*
 * Резервне опитування виписок банок (якщо вебхук загубився).
 * Ліміт monobank: 1 запит statement на рахунок за 60 с — тримаємо паузу через кеш.
 */
Artisan::command('mono:poll', function (MonobankClient $client, DonationMatcher $matcher) {
    Jar::whereNotNull('mono_jar_id')
        ->whereHas('connection', fn ($q) => $q->where('driver', 'personal'))
        ->with('connection')->get()
        ->each(function (Jar $jar) use ($client, $matcher) {
            if (! Cache::add("mono-poll:{$jar->mono_jar_id}", 1, 65)) return;
            $from = ($jar->last_polled_at ?? now()->subHours(3))->copy()->subMinutes(10)->timestamp;
            try {
                $items = array_reverse($client->statement($jar->connection->token, $jar->mono_jar_id, $from)); // старіші першими
                foreach ($items as $item) {
                    $matcher->ingest($jar, Arr::only($item, DonationMatcher::STATEMENT_FIELDS), 'poll');
                }
                $jar->update(['last_polled_at' => now()]);
            } catch (\Throwable $e) {
                $jar->connection->update(['last_error' => Str::limit($e->getMessage(), 250)]);
                $this->warn("{$jar->id}: {$e->getMessage()}");
            }
        });
})->purpose('Опитати виписки банок monobank');

/*
 * Режим без токена (lite): стежимо за балансом публічної банки й зіставляємо приріст за сумою.
 * Неофіційний endpoint — вмикається лише прапорцем MONO_PUBLIC_POLL.
 */
Artisan::command('mono:poll-public', function (MonobankClient $client, DonationMatcher $matcher) {
    if (! config('pozyvnyi.mono.public_poll')) return;
    Jar::whereNotNull('mono_jar_id')->whereHas('connection', fn ($q) => $q->where('driver', 'public'))->get()
        ->each(function (Jar $jar) use ($client, $matcher) {
            try {
                $info = $client->publicJar($jar->mono_jar_id);
                $balance = (int) ($info['amount'] ?? $info['balance'] ?? $jar->balance);
                $delta = $balance - $jar->balance;
                if ($delta > 0 && $jar->last_synced_at) {
                    $matcher->ingest($jar, ['id' => "bal:{$jar->id}:".now()->timestamp, 'time' => now()->timestamp, 'amount' => $delta, 'balance' => $balance], 'public_balance');
                } else {
                    $jar->forceFill(['balance' => $balance, 'last_synced_at' => now()])->save();
                }
            } catch (\Throwable $e) {
                $this->warn($e->getMessage());
            }
        });
})->purpose('Опитати баланси публічних банок (lite)');

Artisan::command('intents:expire', function () {
    $n = DonationIntent::whereIn('status', ['created', 'opened'])->where('expires_at', '<', now())->update(['status' => 'expired']);
    $this->info("expired: {$n}");
})->purpose('Позначити прострочені наміри донатів');

Artisan::command('trust:recalc', function (TrustScoreService $trust) {
    Soldier::whereIn('status', ['verified', 'pending'])->each(fn ($s) => $trust->recalculate($s));
})->purpose('Перерахувати рейтинг довіри');

Artisan::command('verifications:purge', function () {
    $days = config('pozyvnyi.verification.purge_after_days');
    Verification::whereNull('files_purged_at')->whereNotNull('reviewed_at')->where('reviewed_at', '<', now()->subDays($days))
        ->each(function (Verification $v) {
            Storage::disk('local')->delete(array_filter([$v->document_path, $v->selfie_path]));
            $v->update(['document_path' => null, 'selfie_path' => null, 'files_purged_at' => now()]);
        });
})->purpose('Видалити документи верифікації після перевірки');

Artisan::command('social:sync', function (SocialSyncService $sync) {
    SocialAccount::where('auto_import', true)->whereNotNull('access_token')->get()->each(function (SocialAccount $a) use ($sync) {
        $interval = $a->network === 'x' ? 360 : 60; // X платний — рідше
        if ($a->last_synced_at && $a->last_synced_at->gt(now()->subMinutes($interval))) return;
        try { $sync->sync($a); } catch (\Throwable $e) { $this->warn("{$a->id}: {$e->getMessage()}"); }
    });
})->purpose('Імпорт нових публікацій із соцмереж');

// Страховка лічильника лайків: видалення акаунта каскадно прибирає його лайки повз контролер
Artisan::command('posts:recount', function () {
    $n = DB::update('update posts set likes_count = (select count(*) from post_likes where post_likes.post_id = posts.id) where likes_count <> (select count(*) from post_likes where post_likes.post_id = posts.id)');
    $this->info("fixed: {$n}");
})->purpose('Звірити лічильники лайків із таблицею post_likes');

Schedule::command('mono:poll')->everyFiveMinutes()->withoutOverlapping();
Schedule::command('mono:poll-public')->everyTwoMinutes()->withoutOverlapping();
Schedule::command('intents:expire')->everyFiveMinutes();
Schedule::command('social:sync')->everyThirtyMinutes()->withoutOverlapping();
Schedule::command('trust:recalc')->dailyAt('04:00');
Schedule::command('posts:recount')->dailyAt('04:15');
Schedule::command('verifications:purge')->dailyAt('04:30');
