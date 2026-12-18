<?php
namespace App\Services;

use Illuminate\Support\Facades\Cache;

/**
 * Ефемерний стан чату в кеші (Redis): версії тредів, живі чернетки, присутність.
 * SSE-цикли читають лише ці ключі (дешево), а в БД ходять тільки коли версія змінилась.
 */
class ChatState
{
    private const DRAFT_TTL = 8;     // с: клієнт шле keepalive кожні 4 с, поки поле не порожнє
    private const PRESENCE_TTL = 12; // с

    /** Версія треду — змінюється на нове повідомлення / прочитання */
    public static function version(int $threadId): int
    {
        return (int) Cache::get("chat:v:$threadId", 0);
    }

    /** Версія користувача — для глобального лічильника непрочитаних */
    public static function userVersion(int $userId): int
    {
        return (int) Cache::get("chat:uv:$userId", 0);
    }

    public static function bump(int $threadId, ?int ...$userIds): void
    {
        self::inc("chat:v:$threadId");
        foreach ($userIds as $u) if ($u) self::inc("chat:uv:$u");
    }

    public static function setDraft(int $threadId, int $userId, string $text): void
    {
        $key = "chat:draft:$threadId:$userId";
        if (trim($text) === '') { Cache::forget($key); return; }
        $text = mb_substr($text, 0, 2000);
        $prev = Cache::get($key);
        // мітка часу змінюється лише при зміні тексту: keepalive не створює «фальшивого» набору
        $at = ($prev['t'] ?? null) === $text ? ($prev['at'] ?? self::ms()) : self::ms();
        Cache::put($key, ['t' => $text, 'at' => $at], self::DRAFT_TTL);
    }

    public static function draft(int $threadId, ?int $userId): ?array
    {
        return $userId ? Cache::get("chat:draft:$threadId:$userId") : null;
    }

    public static function clearDraft(int $threadId, int $userId): void
    {
        Cache::forget("chat:draft:$threadId:$userId");
    }

    /** Присутність: де саме зараз користувач (у цьому чаті чи просто онлайн) */
    public static function touch(int $userId, ?int $threadId = null): void
    {
        $key = "presence:$userId";
        $cur = Cache::get($key);
        // у треді «перемагає» над загальним онлайном, поки відкрите вікно чату
        if ($threadId === null && ($cur['thread'] ?? null) && time() - ($cur['at'] ?? 0) < 6) return;
        Cache::put($key, ['at' => time(), 'thread' => $threadId], self::PRESENCE_TTL);
    }

    /** here — дивиться цей чат, online — на сайті, offline */
    public static function presence(?int $userId, int $threadId): string
    {
        $p = $userId ? Cache::get("presence:$userId") : null;
        if (! $p) return 'offline';
        return ($p['thread'] ?? null) === $threadId ? 'here' : 'online';
    }

    private static function inc(string $key): void
    {
        Cache::add($key, 0, now()->addDay());
        Cache::increment($key);
    }

    private static function ms(): int
    {
        return (int) floor(microtime(true) * 1000);
    }
}
