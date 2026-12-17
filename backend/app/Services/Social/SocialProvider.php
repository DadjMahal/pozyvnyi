<?php
namespace App\Services\Social;

use App\Models\SocialAccount;

interface SocialProvider
{
    public function authorizeUrl(string $state, string $redirect, ?string $codeChallenge = null): string;

    /** @return array{access_token:string,refresh_token:?string,expires_in:?int,external_id:string,handle:?string,followers:int} */
    public function exchange(string $code, string $redirect, ?string $verifier = null): array;

    /** @return array{followers:int,handle:?string} */
    public function profile(SocialAccount $a): array;

    /** Нормалізовані публікації: external_id,type,caption,cover_url,permalink,embed_url,metric,duration,published_at */
    public function fetchRecent(SocialAccount $a): array;
}
