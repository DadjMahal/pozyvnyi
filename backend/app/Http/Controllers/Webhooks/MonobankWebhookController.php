<?php
namespace App\Http\Controllers\Webhooks;

use App\Http\Controllers\Controller;
use App\Jobs\ProcessMonobankItem;
use App\Models\MonoConnection;
use App\Services\Donations\DonationMatcher;
use App\Services\Monobank\WebhookSignature;
use Illuminate\Http\Request;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\Log;

/**
 * POST /api/webhooks/monobank/{secret}
 * monobank шле {type:"StatementItem", data:{account, statementItem}} для ВСІХ рахунків токена.
 * Ми обробляємо лише події банок, які військовий підключив; події по картках не зберігаємо.
 */
class MonobankWebhookController extends Controller
{
    /** monobank перевіряє адресу GET-запитом під час підписки */
    public function ping(string $secret)
    {
        MonoConnection::where('webhook_secret', $secret)->where('webhook_status', 'subscribed')->update(['webhook_status' => 'active']);
        return response('ok');
    }

    public function handle(Request $request, string $secret, WebhookSignature $signature)
    {
        $conn = MonoConnection::where('webhook_secret', $secret)->first();
        if (! $conn) return response('ok');

        if (config('pozyvnyi.mono.verify_signature') && ! $signature->verify($request->getContent(), (string) $request->header('X-Sign'))) {
            Log::warning('monobank webhook: bad signature', ['connection' => $conn->id]);
            return response('bad signature', 400);
        }

        $payload = $request->json()->all();
        if (($payload['type'] ?? null) !== 'StatementItem') return response('ok');

        $conn->forceFill(['last_event_at' => now(), 'webhook_status' => 'active', 'last_error' => null])->save();

        $account = $payload['data']['account'] ?? null;
        $item = $payload['data']['statementItem'] ?? null;
        $jar = $account ? $conn->jars()->where('mono_jar_id', $account)->first() : null;
        if (! $jar || ! is_array($item)) return response('ok');

        // у чергу — лише потрібні поля, без даних карток
        ProcessMonobankItem::dispatch($jar->id, Arr::only($item, DonationMatcher::STATEMENT_FIELDS), 'webhook');
        return response('ok');
    }
}
