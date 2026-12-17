<?php
// Симуляція StatementItem від monobank для заданого наміру (CLI-арг: код)
require __DIR__.'/vendor/autoload.php';
$app = require __DIR__.'/bootstrap/app.php';
$app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();

use App\Models\DonationIntent;
use App\Jobs\ProcessMonobankItem;

$code = $argv[1] ?? exit("usage: php sim_donation.php TK8EJ [name] [anon]\n");
$donorName = $argv[2] ?? null;
$anon = ($argv[3] ?? '0') === '1';

$intent = DonationIntent::where('code', strtoupper(preg_replace('/^PZ-?/i', '', $code)))->first();
if (! $intent) { echo "intent not found: $code\n"; exit(1); }
if ($donorName !== null) { $intent->update(['donor_name' => $donorName, 'is_anonymous' => $anon]); }

echo "sim: {$intent->displayCode()} suggested={$intent->suggested_amount} donor=" . ($anon ? 'anon' : ($donorName ?? $intent->donor_name)) . "\n";

ProcessMonobankItem::dispatch($intent->jar_id, [
    'id' => 'sim-'.uniqid(),
    'time' => time(),
    'amount' => $intent->suggested_amount,
    'comment' => $intent->comment,
    'description' => $anon || $donorName === null ? null : 'Від: '.$donorName,
    'balance' => 0,
], 'webhook');
echo "dispatched\n";
