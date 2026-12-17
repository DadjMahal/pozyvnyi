<?php
namespace App\Services;

/**
 * Базовий OPSEC-фільтр для чатів і постів.
 * Не замінює модерацію, але відсікає найочевидніше: координати, MGRS, описи позицій.
 */
class OpsecFilter
{
    private const PATTERNS = [
        '/\d{1,2}[.,]\d{3,}\s*[,;\s]\s*\d{1,3}[.,]\d{3,}/u' => 'координати',
        '/\b\d{2}[.,]\d{4,}\b/u' => 'схоже на координату',
        '/\b\d{1,2}[C-HJ-NP-X]\s?[A-HJ-NP-Z]{2}\s?\d{4,10}\b/u' => 'MGRS-квадрат',
        '/(координат|квадрат\s*\d|дислокац|позиці[яїю]\s+(в|у|біля|за))/iu' => 'інформація про позиції',
    ];

    public function check(?string $text): ?string
    {
        foreach (self::PATTERNS as $re => $reason) {
            if ($text && preg_match($re, $text)) return $reason;
        }
        return null;
    }

    public function assertClean(?string $text): void
    {
        if ($reason = $this->check($text)) {
            abort(422, "OPSEC: повідомлення схоже на {$reason} — не надіслано");
        }
    }
}
