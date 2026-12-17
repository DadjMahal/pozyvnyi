<?php
namespace Database\Seeders;

use App\Models\Donation;
use App\Models\DonationIntent;
use App\Models\Jar;
use App\Models\MonoConnection;
use App\Models\Report;
use App\Models\SocialAccount;
use App\Models\Soldier;
use App\Models\User;
use App\Services\TrustScoreService;
use Illuminate\Database\Seeder;
use Illuminate\Support\Str;

class DatabaseSeeder extends Seeder
{
    public function run(TrustScoreService $trust): void
    {
        User::firstOrCreate(['email' => env('ADMIN_EMAIL', 'admin@pozyvnyi.local')], [
            'name' => 'Адмін', 'password' => env('ADMIN_PASSWORD', 'change-me-now'), 'role' => 'admin',
        ]);
        User::firstOrCreate(['email' => 'moderator@pozyvnyi.local'], ['name' => 'Модератор', 'password' => 'change-me-now', 'role' => 'moderator']);
        User::firstOrCreate(['email' => 'donor@pozyvnyi.local'], ['name' => 'Олена', 'password' => 'password123', 'role' => 'donor']);

        $defs = [
            ['grim', 'Грім', 'Оператор БпЛА', 'Аеророзвідка', 'Запорізький напрямок', 'Знімаю будні розрахунку без пафосу. Кола — паливо для мозку, тепловізор — очі вночі.',
                ['theme' => 'olive', 'bg' => 'camo', 'font' => 'stencil', 'shape' => 'square'], ['ig' => 48200, 'tt' => 121000, 'x' => 9300]],
            ['ksena', 'Ксена', 'Бойова медикиня', 'Медрота', 'Покровський напрямок', 'Тактична медицина, турнікети й чорний гумор. Кожна гривня — чийсь шанс.',
                ['theme' => 'snow', 'bg' => 'topo', 'font' => 'serif', 'shape' => 'round'], ['ig' => 86400, 'tt' => 54000, 'x' => 21000]],
            ['bober', 'Бобер', 'Сапер', 'Інженерний батальйон', 'Харківський напрямок', 'Розміную поля і серця. TikTok — моя окопна трибуна.',
                ['theme' => 'night', 'bg' => 'grid', 'font' => 'tech', 'shape' => 'chamfer'], ['ig' => 12100, 'tt' => 208000, 'x' => 0]],
        ];

        foreach ($defs as [$slug, $cs, $role, $unit, $front, $bio, $design, $followers]) {
            $user = User::firstOrCreate(['email' => "{$slug}@pozyvnyi.local"], ['name' => $cs, 'password' => 'password123', 'role' => 'soldier']);
            $s = Soldier::updateOrCreate(['user_id' => $user->id], [
                'slug' => $slug, 'callsign' => $cs, 'full_name' => 'Демо Демович', 'role_title' => $role, 'unit_public' => $unit,
                'front' => $front, 'bio' => $bio, 'status' => 'verified', 'verified_at' => now(), 'ref_code' => strtoupper(Str::random(8)),
                'design' => array_merge(Soldier::defaultDesign(), $design), 'followers' => $followers,
            ]);
            $conn = MonoConnection::updateOrCreate(['soldier_id' => $s->id], ['driver' => 'personal', 'token' => 'demo-token', 'webhook_secret' => (string) Str::uuid(), 'webhook_status' => 'active', 'last_event_at' => now()]);
            $jar = Jar::updateOrCreate(['soldier_id' => $s->id, 'send_id' => 'DEMO'.strtoupper($slug)], [
                'mono_connection_id' => $conn->id, 'mono_jar_id' => 'demo-jar-'.$slug, 'title' => 'Банка '.$cs, 'balance' => 19640000, 'is_primary' => true,
            ]);
            if ($s->funItems()->doesntExist()) {
                foreach ([['🥤', 'Кола', 4000], ['🌯', 'Шавуха', 15000], ['☕', 'Кава', 7000], ['⚡', 'Енергетик', 6000], ['🍫', 'Снікерс', 4500], ['🍕', 'Піца на всіх', 60000]] as $i => [$e, $t, $p]) {
                    $s->funItems()->create(['emoji' => $e, 'title' => $t, 'price' => $p, 'sort' => $i]);
                }
                $s->goals()->create(['title' => $slug === 'ksena' ? 'Аптечки IFAK × 20' : 'Mavic 3T', 'description' => 'Основний збір', 'target' => 28000000, 'raised' => 19640000, 'is_urgent' => true, 'jar_id' => $jar->id]);
                $done = $s->goals()->create(['title' => 'Starlink Mini', 'description' => "Зв'язок на позиції", 'target' => 1800000, 'raised' => 1800000, 'status' => 'closed', 'closed_at' => now()->subDays(20)]);
                Report::create(['soldier_id' => $s->id, 'goal_id' => $done->id, 'title' => 'Starlink Mini', 'body' => 'Куплено Starlink Mini і павербанк. Залишок пішов на каву для розрахунку.',
                    'raised' => 1800000, 'spent' => 1765000, 'confirmations_count' => 312, 'published_at' => now()->subDays(15)]);
                $s->posts()->create(['body' => 'Нічний виліт на тепловізорі, який нам позичили. Свій уже зібраний на 70%. Дякую кожному 🫡', 'likes_count' => 3120]);
                $s->links()->create(['emoji' => '✈️', 'title' => 'Telegram-канал', 'url' => 'https://t.me/']);
                foreach (['ig', 'tt'] as $n) {
                    $acc = SocialAccount::updateOrCreate(['soldier_id' => $s->id, 'network' => $n], ['handle' => $slug.($n === 'tt' ? '.front' : '.ua'), 'followers' => $followers[$n]]);
                    foreach (range(1, 4) as $k) {
                        $acc->items()->create(['soldier_id' => $s->id, 'network' => $n, 'external_id' => "{$n}-{$slug}-{$k}", 'type' => $n === 'tt' || $k % 2 ? 'reel' : 'photo',
                            'caption' => "Демо-публікація #{$k}", 'metric' => random_int(5000, 2000000), 'duration' => 30 + $k, 'published_at' => now()->subDays($k * 2)]);
                    }
                }
                $intent = DonationIntent::create([
                    'code' => DonationIntent::uniqueCode(), 'soldier_id' => $s->id, 'jar_id' => $jar->id, 'target_type' => 'fun', 'quantity' => 2,
                    'label' => '🌯 Шавуха ×2', 'expected_amount' => 30000, 'suggested_amount' => 30037, 'comment' => 'PZ-DEMO 🌯 Шавуха ×2',
                    'jar_url' => $jar->publicUrl(), 'donor_name' => 'Олена', 'status' => 'matched', 'matched_at' => now(), 'expires_at' => now()->addMinutes(45),
                ]);
                $d = Donation::create(['soldier_id' => $s->id, 'jar_id' => $jar->id, 'intent_id' => $intent->id, 'mono_statement_id' => 'demo-'.$slug.'-1', 'amount' => 30037,
                    'comment' => $intent->comment, 'counter_label' => 'Олена К.', 'occurred_at' => now()->subHour(), 'source' => 'webhook', 'match_method' => 'code', 'match_confidence' => 100, 'is_public' => true]);
                $intent->update(['donation_id' => $d->id]);
            }
            $trust->recalculate($s);
        }
    }
}
