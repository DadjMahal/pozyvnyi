<?php
namespace App\Services\Monobank;

use Illuminate\Http\Client\PendingRequest;
use Illuminate\Http\Client\Response;
use Illuminate\Support\Facades\Http;
use RuntimeException;

/**
 * Клієнт monobank Open API.
 * Особистий API: X-Token власника. Ліміти: client-info і statement — 1 запит / 60 с (statement — на рахунок).
 */
class MonobankClient
{
    private function http(?string $token = null): PendingRequest
    {
        $h = Http::baseUrl(config('pozyvnyi.mono.api'))->timeout(10)->acceptJson();
        return $token ? $h->withHeaders(['X-Token' => $token]) : $h;
    }

    /** Клієнт, рахунки та банки (jars: id, sendId, title, balance, goal) */
    public function clientInfo(string $token): array
    {
        return $this->guard($this->http($token)->get('/personal/client-info'))->json();
    }

    /** Підписка на вебхук. Увага: у токена може бути лише одна адреса вебхука. */
    public function setWebhook(string $token, string $url): void
    {
        $this->guard($this->http($token)->post('/personal/webhook', ['webHookUrl' => $url]));
    }

    /** Виписка по рахунку/банці (до 31 доби + 1 год, до 500 рядків, новіші першими) */
    public function statement(string $token, string $account, int $from, ?int $to = null): array
    {
        $path = "/personal/statement/{$account}/{$from}".($to ? "/{$to}" : '');
        return $this->guard($this->http($token)->get($path))->json() ?? [];
    }

    /**
     * Публічна інформація про банку без токена (неофіційний, задокументований спільнотою endpoint).
     * Може змінитися — використовується лише в режимі "lite" і за прапорцем MONO_PUBLIC_POLL.
     */
    public function publicJar(string $longJarId): array
    {
        return $this->guard($this->http()->get("/bank/jar/{$longJarId}"))->json();
    }

    private function guard(Response $r): Response
    {
        if ($r->status() === 429) {
            throw new RuntimeException('monobank: забагато запитів, спробуйте за хвилину', 429);
        }
        if ($r->failed()) {
            throw new RuntimeException('monobank: '.($r->json('errorDescription') ?? $r->status()), $r->status());
        }
        return $r;
    }
}
