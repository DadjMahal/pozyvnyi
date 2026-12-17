<?php
namespace App\Services\Donations;

use App\Models\DonationIntent;
use App\Models\Jar;
use App\Models\Setting;
use App\Models\Soldier;
use App\Models\User;
use App\Services\Monobank\JarLinkBuilder;
use Illuminate\Http\Request;

/**
 * Створює "намір донату": унікальний код PZ-XXXXX + сума з кодовими копійками + посилання на банку.
 * Гроші ми не приймаємо — донатер платить напряму в банку monobank військового.
 */
class DonationIntentService
{
    public function __construct(private JarLinkBuilder $links) {}

    public function create(Soldier $s, array $data, ?User $user, Request $request): DonationIntent
    {
        $type = $data['target_type'];
        $qty = max(1, min(99, (int) ($data['quantity'] ?? 1)));
        $jar = null;

        if ($type === 'fun') {
            $item = $s->funItems()->findOrFail($data['target_id']);
            $expected = $item->price * $qty;
            $label = trim($item->emoji.' '.$item->title.($qty > 1 ? ' ×'.$qty : ''));
            $jar = $item->jar ?? $s->primaryJar();
        } elseif ($type === 'goal') {
            $goal = $s->goals()->where('status', 'open')->findOrFail($data['target_id']);
            $expected = (int) round(((float) $data['amount']) * 100);
            $label = $goal->title;
            $jar = $goal->jar ?? $s->primaryJar();
        } else {
            $expected = (int) round(((float) ($data['amount'] ?? 0)) * 100);
            $label = 'Донат';
            $jar = $s->primaryJar();
        }

        abort_if(! $jar, 422, 'Військовий ще не підключив банку monobank');
        abort_if($expected < config('pozyvnyi.intent.min_amount'), 422, 'Мінімальна сума — ₴10');

        $code = DonationIntent::uniqueCode();
        $tagging = (bool) Setting::get('kopeck_tagging', config('pozyvnyi.intent.kopeck_tagging'));
        $suggested = $tagging ? $this->tagAmount($jar, $expected) : $expected;
        $comment = mb_substr('PZ-'.$code.' '.$label, 0, 150);
        $ttl = (int) Setting::get('intent_ttl_minutes', config('pozyvnyi.intent.ttl_minutes'));

        return DonationIntent::create([
            'code' => $code,
            'soldier_id' => $s->id,
            'jar_id' => $jar->id,
            'target_type' => $type,
            'target_id' => $data['target_id'] ?? null,
            'content_type' => $data['content_type'] ?? null,
            'content_id' => $data['content_id'] ?? null,
            'quantity' => $qty,
            'label' => mb_substr($label, 0, 120),
            'expected_amount' => $expected,
            'suggested_amount' => $suggested,
            'comment' => $comment,
            'jar_url' => $this->links->build($jar, $suggested, $comment),
            'donor_user_id' => $user?->id,
            'donor_name' => $user?->name ?? ($data['donor_name'] ?? null),
            'is_anonymous' => (bool) ($data['anonymous'] ?? false),
            'message' => $data['message'] ?? null,
            'source' => ['ref' => mb_substr((string) $request->header('referer'), 0, 255), 'utm' => $data['utm'] ?? null],
            'ip_hash' => hash('sha256', $request->ip().config('app.key')),
            'expires_at' => now()->addMinutes($ttl),
        ]);
    }

    /** ₴150.00 -> ₴150.37: вільні копійки серед відкритих намірів цієї банки з тією ж базовою сумою */
    private function tagAmount(Jar $jar, int $expected): int
    {
        if ($expected % 100 !== 0) return $expected; // донатер сам ввів копійки
        $used = DonationIntent::where('jar_id', $jar->id)
            ->whereIn('status', ['created', 'opened'])
            ->where('created_at', '>=', now()->subMinutes(config('pozyvnyi.intent.match_window_before')))
            ->whereBetween('suggested_amount', [$expected + 1, $expected + 99])
            ->pluck('suggested_amount')->map(fn ($v) => $v - $expected)->all();
        $free = array_values(array_diff(range(1, 99), $used));
        return $expected + ($free ? $free[array_rand($free)] : 0);
    }
}
