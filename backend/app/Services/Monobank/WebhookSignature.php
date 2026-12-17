<?php
namespace App\Services\Monobank;

/**
 * Перевірка X-Sign вебхука (ECDSA secp256k1, SHA-256 від тіла).
 * Офіційна документація особистого API підпис не описує; формат (сирий r||s у base64)
 * зафіксований спільнотою. Вмикайте MONO_VERIFY_SIGNATURE лише після перевірки на реальних подіях.
 * Публічний ключ (PEM) задається в MONO_WEBHOOK_PUBKEY.
 */
class WebhookSignature
{
    public function verify(string $body, string $xSign): bool
    {
        $pem = config('pozyvnyi.mono.webhook_pubkey');
        if (! $pem || ! $xSign) return false;
        $raw = base64_decode($xSign, true);
        if ($raw === false) return false;
        $der = strlen($raw) === 64 ? $this->rawToDer($raw) : $raw;
        return openssl_verify($body, $der, $pem, OPENSSL_ALGO_SHA256) === 1;
    }

    private function rawToDer(string $raw): string
    {
        $int = function (string $b): string {
            $b = ltrim($b, "\x00");
            if ($b === '') $b = "\x00";
            if (ord($b[0]) > 0x7f) $b = "\x00".$b;
            return "\x02".chr(strlen($b)).$b;
        };
        $seq = $int(substr($raw, 0, 32)).$int(substr($raw, 32, 32));
        return "\x30".chr(strlen($seq)).$seq;
    }
}
