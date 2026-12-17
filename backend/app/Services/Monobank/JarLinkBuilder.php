<?php
namespace App\Services\Monobank;

use App\Models\Jar;

/**
 * Будує посилання на банку з підставленою сумою і коментарем.
 * Назви параметрів винесені в конфіг (MONO_JAR_AMOUNT_PARAM / MONO_JAR_COMMENT_PARAM):
 * перевірте їх на живій банці — якщо monobank їх змінить, трекінг продовжить працювати
 * через "кодові копійки" та часове вікно (див. DonationMatcher).
 */
class JarLinkBuilder
{
    public function build(Jar $jar, int $amountKop, string $comment): string
    {
        $params = array_filter([
            config('pozyvnyi.mono.jar_amount_param') => $amountKop > 0 ? number_format($amountKop / 100, 2, '.', '') : null,
            config('pozyvnyi.mono.jar_comment_param') => $comment,
        ], fn ($v, $k) => $k && $v !== null && $v !== '', ARRAY_FILTER_USE_BOTH);

        return $jar->publicUrl().($params ? '?'.http_build_query($params, '', '&', PHP_QUERY_RFC3986) : '');
    }
}
