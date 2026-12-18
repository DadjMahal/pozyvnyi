<?php
namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\DonationIntent;
use App\Models\Soldier;
use App\Services\Donations\DonationIntentService;
use Illuminate\Http\Request;

/**
 * Намір донату: фронт створює його перед переходом у банку monobank,
 * потім опитує статус, поки вебхук не підтвердить платіж.
 */
class IntentController extends Controller
{
    public function store(Request $r, DonationIntentService $service)
    {
        $data = $r->validate([
            'soldier' => 'required|string|exists:soldiers,slug',
            'target_type' => 'required|in:fun,goal,free',
            'target_id' => 'nullable|integer',
            'quantity' => 'nullable|integer|min:1|max:99',
            'amount' => 'nullable|required_unless:target_type,fun|numeric|min:10|max:500000',
            'message' => 'nullable|string|max:280',
            'donor_name' => 'nullable|string|max:60',
            'anonymous' => 'boolean',
            'content_type' => 'nullable|in:post,social',
            'content_id' => 'nullable|integer',
            'utm' => 'nullable|array',
        ]);
        // донатити можна будь-якому публічному профілю (верифікація добровільна, впливає на довіру)
        $soldier = Soldier::where('slug', $data['soldier'])->whereNotIn('status', ['rejected', 'blocked'])->firstOrFail();
        $intent = $service->create($soldier, $data, $r->user('sanctum'), $r);
        return response()->json($intent->toApi(), 201);
    }

    public function show(string $code)
    {
        $intent = DonationIntent::where('code', $this->clean($code))->with('donation')->firstOrFail();
        return $intent->toApi();
    }

    public function opened(string $code)
    {
        DonationIntent::where('code', $this->clean($code))->where('status', 'created')->update(['status' => 'opened', 'opened_at' => now()]);
        return response()->noContent();
    }

    private function clean(string $code): string
    {
        return strtoupper(preg_replace('/^PZ-?/i', '', $code));
    }
}
