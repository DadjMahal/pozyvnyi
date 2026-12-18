<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/** Cache-Control для публічних GET без токена: браузер/CDN кешують, бекенд відпочиває */
class PublicCache
{
    /** @param Closure(Request): Response $next */
    public function handle(Request $request, Closure $next, int $seconds = 30): Response
    {
        $res = $next($request);
        if (! $request->isMethod('GET') || $res->getStatusCode() !== 200) {
            return $res;
        }
        $res->headers->set('Cache-Control', $request->bearerToken()
            ? 'private, no-cache'
            : "public, max-age={$seconds}, stale-while-revalidate=".($seconds * 4));
        $res->headers->set('Vary', 'Authorization');

        return $res;
    }
}
