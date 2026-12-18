<?php
namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;

/** Після будь-якої зміни в кабінеті скидаємо кеш публічної сторінки військового */
class BustProfileCache
{
    public function handle(Request $request, Closure $next)
    {
        $response = $next($request);
        if (! $request->isMethodSafe()) $request->user()?->soldier?->forgetPublic();
        return $response;
    }
}
