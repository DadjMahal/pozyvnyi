<?php

namespace Database\Seeders;

use App\Models\Donation;
use App\Models\Jar;
use App\Models\MonoConnection;
use App\Models\Soldier;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

/**
 * Навантажувальний сідер: 1000 акаунтів.
 * Запуск: php artisan db:seed --class=LoadTestSeeder --force
 * (не стирає наявні дані; повторний запуск пропускає вже створених)
 */
class LoadTestSeeder extends Seeder
{
    public function run(): void
    {
        $start = microtime(true);
        $hash = Hash::make('password123'); // один хеш на всіх — швидкість
        $now = now();
        $made = 0;

        // ---------- 950 донорів ----------
        $existing = User::where('email', 'like', '%@loadtest.pozyvnyi.local')->count();
        if ($existing >= 950) {
            $this->command?->info("Донорів уже {$existing} — пропускаю.");
        } else {
            $first = ['Олександр','Андрій','Сергій','Дмитро','Іван','Максим','Тарас','Василь','Петро','Юрій','Олена','Ірина','Наталія','Оксана','Катерина','Марія','Софія','Аліна','Вікторія','Тетяна'];
            $last = ['Коваленко','Шевченко','Бондаренко','Ткаченко','Мельник','Кравченко','Оліфіренко','Полішко','Лисенко','Марченко','Гончаренко','Савченко','Руденко','Мороз','Гончар','Степаненко'];
            foreach (array_chunk(range(1, 950), 200) as $chunk) {
                $rows = [];
                foreach ($chunk as $i) {
                    $t = $now->copy()->subDays(random_int(1, 120))->subMinutes(random_int(0, 1440));
                    $rows[] = [
                        'name' => $first[array_rand($first)].' '.$last[array_rand($last)],
                        'email' => "loaduser{$i}@loadtest.pozyvnyi.local",
                        'password' => $hash,
                        'role' => 'donor',
                        'created_at' => $t, 'updated_at' => $t,
                    ];
                }
                User::insertOrIgnore($rows);
                $made += count($rows);
            }
        }

        // ---------- 40 військових у статусі draft (на верифікації) ----------
        for ($i = 1; $i <= 40; $i++) {
            $email = "loadsoldier{$i}@loadtest.pozyvnyi.local";
            if (User::where('email', $email)->exists()) continue;
            $u = User::create(['name' => "Тестовий {$i}", 'email' => $email, 'password' => $hash, 'role' => 'soldier']);
            Soldier::create([
                'user_id' => $u->id, 'callsign' => 'Сокіл-'.$i, 'slug' => 'sokol-'.Str::random(4).'-'.$i,
                'status' => 'draft', 'design' => Soldier::defaultDesign(),
            ]);
            $made++;
        }

        // ---------- 10 верифікованих військових з повним набором ----------
        $roles = ['Оператор БпЛА','Медик','Сапер','Артилерист','Зв\'язківець','Механік','Розвідник','Снайпер','Водій Евакуації','Штурмовик'];
        $fronts = ['Харківський','Запорізький','Донецький','Луганський','Покровський','Куп\'янський'];
        for ($i = 1; $i <= 10; $i++) {
            $email = "loadverified{$i}@loadtest.pozyvnyi.local";
            $user = User::where('email', $email)->first();
            if (! $user) {
                $user = User::create(['name' => 'Вій '.$i, 'email' => $email, 'password' => $hash, 'role' => 'soldier']);
            }
            if (Soldier::where('user_id', $user->id)->exists()) continue;

            $s = Soldier::create([
                'user_id' => $user->id, 'callsign' => 'Вєтєр-'.$i, 'slug' => 'veter-'.Str::random(4).'-'.$i,
                'full_name' => 'Навантажувальний Тест', 'role_title' => $roles[$i - 1], 'unit_public' => 'Тестова бригада',
                'front' => $fronts[array_rand($fronts)], 'bio' => 'Акаунт для навантажувального тестування каталогу.',
                'status' => 'verified', 'verified_at' => $now, 'ref_code' => strtoupper(Str::random(8)),
                'design' => Soldier::defaultDesign(), 'followers' => ['ig' => random_int(1000, 90000)],
            ]);

            $conn = MonoConnection::create(['soldier_id' => $s->id, 'driver' => 'personal', 'token' => 'demo-token', 'webhook_secret' => (string) Str::uuid(), 'webhook_status' => 'active']);
            $jar = Jar::create(['soldier_id' => $s->id, 'mono_connection_id' => $conn->id, 'mono_jar_id' => 'load-jar-'.$i, 'send_id' => 'LOAD'.$i, 'title' => 'Банка Вєтєр-'.$i, 'balance' => random_int(100000, 5000000), 'is_primary' => true]);
            foreach ([['☕','Кава',7000],['🌯','Шавуха',15000],['🥤','Кола',4000]] as $k => [$e, $t, $p]) {
                $s->funItems()->create(['emoji' => $e, 'title' => $t, 'price' => $p, 'sort' => $k]);
            }

            // по 5 органічних донатів на кожного — щоб supporters-стрічки були під навантаженням
            foreach (range(1, 5) as $k) {
                Donation::create([
                    'soldier_id' => $s->id, 'jar_id' => $jar->id, 'mono_statement_id' => 'load-'.$i.'-'.$k.'-'.Str::random(6),
                    'amount' => random_int(5000, 300000), 'counter_label' => null,
                    'occurred_at' => $now->copy()->subDays(random_int(1, 30)), 'source' => 'webhook',
                    'match_method' => 'none', 'is_public' => true,
                ]);
            }
            $made++;
        }

        $elapsed = round(microtime(true) - $start, 1);
        $this->command?->info("Готово за {$elapsed}s. Створено/перевірено записів: {$made}. Користувачів у БД: ".User::count());
    }
}
