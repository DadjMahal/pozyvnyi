<?php
namespace App\Http\Controllers\Api\Me;

use App\Http\Controllers\Controller;
use App\Models\Jar;
use App\Models\MonoConnection;
use App\Models\Soldier;
use App\Services\Monobank\MonobankClient;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use RuntimeException;

/**
 * Підключення банок monobank.
 * personal — військовий вставляє особистий токен з api.monobank.ua; ми підписуємось на вебхук
 *            і зберігаємо лише події вибраних банок (MVP / пілот, див. README про корпоративний API).
 * public   — "lite": лише посилання на банку, без автоматичного підтвердження донатів.
 */
class MonobankController extends Controller
{
    public function __construct(private MonobankClient $mono) {}

    public function show()
    {
        $s = $this->currentSoldier();
        return ['connection' => $s->monoConnection?->load('jars')->toApi(), 'jars' => $s->jars->map->toApi()->values()];
    }

    /** Крок 1: перевіряємо токен і повертаємо список банок */
    public function token(Request $r)
    {
        $token = trim($r->validate(['token' => 'required|string|min:20|max:200'])['token']);
        $s = $this->currentSoldier();
        try {
            $info = $this->mono->clientInfo($token);
        } catch (RuntimeException $e) {
            abort($e->getCode() === 429 ? 429 : 422, $e->getCode() === 429
                ? 'monobank дозволяє 1 запит на хвилину. Спробуйте ще раз за хвилину.'
                : 'Токен не прийнято monobank. Перевірте, що скопіювали його повністю.');
        }
        $jars = collect($info['jars'] ?? [])->map(fn ($j) => [
            'id' => $j['id'], 'sendId' => $j['sendId'], 'title' => $j['title'] ?? 'Банка',
            'balance' => (int) ($j['balance'] ?? 0), 'goal' => isset($j['goal']) ? (int) $j['goal'] : null,
        ])->values()->all();

        MonoConnection::updateOrCreate(['soldier_id' => $s->id], [
            'driver' => 'personal', 'token' => $token, 'client_id' => $info['clientId'] ?? null,
            'webhook_secret' => $s->monoConnection?->webhook_secret ?? (string) Str::uuid(),
            'meta' => ['available_jars' => $jars, 'previous_webhook' => $info['webHookUrl'] ?? null],
        ]);
        return ['jars' => $jars, 'hadWebhook' => ! empty($info['webHookUrl'])];
    }

    /** Крок 2: вибір банок і підписка на вебхук */
    public function jars(Request $r)
    {
        $d = $r->validate(['jar_ids' => 'required|array|min:1|max:5', 'jar_ids.*' => 'string', 'primary' => 'required|string']);
        $s = $this->currentSoldier();
        $conn = $s->monoConnection;
        abort_if(! $conn || $conn->driver !== 'personal', 422, 'Спершу підключіть токен');
        $available = collect($conn->meta['available_jars'] ?? [])->keyBy('id');

        DB::transaction(function () use ($d, $s, $conn, $available) {
            $keep = [];
            foreach ($d['jar_ids'] as $id) {
                $j = $available->get($id);
                abort_if(! $j, 422, 'Банку не знайдено');
                $sendId = preg_replace('#^jar/#i', '', (string) ($j['sendId'] ?? ''));
                // lite-банка з таким самим send_id? Підвищуємо її до tracked замість дубліката
                $jar = Jar::where('soldier_id', $s->id)->where('send_id', $sendId)->first();
                $jar = $jar
                    ? $jar->fill(['title' => $j['title'] ?? $jar->title])
                    : new Jar(['soldier_id' => $s->id]);
                $jar->forceFill([
                    'mono_connection_id' => $conn->id, 'mono_jar_id' => $id, 'send_id' => $sendId,
                    'title' => $j['title'] ?? ($jar->title ?: 'Банка'),
                    'balance' => (int) ($j['balance'] ?? 0), 'goal_amount' => isset($j['goal']) ? (int) $j['goal'] : null,
                    'is_primary' => $id === $d['primary'], 'last_synced_at' => now(),
                ])->save();
                $keep[] = $jar->id;
            }
            // невибрані банки відв'язуємо від трекінгу, але не видаляємо (історія донатів)
            Jar::where('soldier_id', $s->id)->whereNotIn('id', $keep)->update(['mono_connection_id' => null, 'mono_jar_id' => null, 'is_primary' => false]);
        });

        try {
            $this->mono->setWebhook($conn->token, $conn->webhookUrl());
            $conn->update(['webhook_status' => 'subscribed', 'last_error' => null]);
        } catch (RuntimeException $e) {
            $conn->update(['webhook_status' => 'error', 'last_error' => Str::limit($e->getMessage(), 250)]);
        }
        return $conn->fresh('jars')->toApi();
    }

    /** Lite: тільки посилання на банку (донати показуються, але не підтверджуються автоматично) */
    public function lite(Request $r)
    {
        $url = $r->validate(['url' => ['required', 'regex:#^https://send\.monobank\.ua/jar/[A-Za-z0-9]+#']])['url'];
        // беремо останній сегмент: посилання може бути і з двійним /jar/jar/ (як monobank іноді віддає)
        preg_match('#/jar/([A-Za-z0-9]+)/?$#', $url, $m);
        $s = $this->currentSoldier();

        $conn = $s->monoConnection;
        if (! $conn) {
            // ніякого підключення ще нема — створюємо lite-з'єднання без токена
            $conn = MonoConnection::create(['soldier_id' => $s->id, 'driver' => 'public', 'webhook_secret' => (string) Str::uuid(), 'webhook_status' => 'none']);
        }
        // Якщо особисте підключення (токен) вже є — НЕ чіпаємо його: банка-посилання
        // живе поруч без трекінгу (mono_jar_id залишається null, вебхук її пропускає)

        // дублікати не потрібні: банка з таким send_id вже існує?
        if ($existing = Jar::where('soldier_id', $s->id)->where('send_id', $m[1])->first()) {
            abort_if($existing->mono_jar_id, 422, 'Ця банка вже підключена з автопідтвердженням — посилання на неї додавати не треба');
            if (! $s->jars()->where('is_primary', true)->exists()) $existing->update(['is_primary' => true]);
            return $conn->fresh('jars')->toApi();
        }

        Jar::create([
            'soldier_id' => $s->id, 'mono_connection_id' => $conn->id, 'send_id' => $m[1],
            // без назви — коротка впізнавана з ID посилання (справжня з'явиться після підключення токеном)
            'title' => $r->input('title') ?: ('Банка ·'.substr($m[1], -4)),
            'is_primary' => ! $s->jars()->where('is_primary', true)->exists(),
        ]);
        return $conn->fresh('jars')->toApi();
    }

    public function primary(Jar $jar)
    {
        $s = $this->currentSoldier();
        abort_if($jar->soldier_id !== $s->id, 404);
        $s->jars()->update(['is_primary' => false]);
        $jar->update(['is_primary' => true]);
        return response()->noContent();
    }

    /** Перейменувати свою банку (для банок-посилань, де назву ми не бачимо) */
    public function rename(Request $r, Jar $jar)
    {
        abort_if($jar->soldier_id !== $this->currentSoldier()->id, 404);
        $d = $r->validate(['title' => 'required|string|min:1|max:40']);
        $jar->update(['title' => trim($d['title'])]);
        return $jar->toApi();
    }

    public function destroy()
    {
        $s = $this->currentSoldier();
        if ($conn = $s->monoConnection) {
            if ($conn->driver === 'personal' && $conn->token) {
                // Відписуємось лише якщо вебхук досі наш (не чіпаємо чужі інтеграції військового)
                try {
                    $info = $this->mono->clientInfo($conn->token);
                    if (($info['webHookUrl'] ?? null) === $conn->webhookUrl()) $this->mono->setWebhook($conn->token, '');
                } catch (RuntimeException) {}
            }
            $conn->delete(); // токен видаляється разом із записом
        }
        // банки без донатів видаляємо повністю (чистий стан після відключення),
        // з донатами — лишаемо для історії, але відв'язуємо від трекінгу
        $this->cleanupJars($s);
        return response()->noContent();
    }

    /** Правило прибирання банок: без донатів — delete, з донатами — detach */
    private function cleanupJars(Soldier $s, ?array $keepIds = null): void
    {
        Jar::where('soldier_id', $s->id)
            ->when($keepIds !== null, fn ($q) => $q->whereNotIn('id', $keepIds))
            ->withCount('donations')
            ->get()
            ->each(function (Jar $j) {
                if ($j->donations_count === 0) { $j->delete(); return; }
                $j->update(['mono_jar_id' => null, 'mono_connection_id' => null, 'is_primary' => false]);
            });
    }
}
