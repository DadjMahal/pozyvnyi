<?php
namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;

class EnsureRole
{
    /** Використання: ->middleware('role:moderator,admin') */
    public function handle(Request $request, Closure $next, string ...$roles)
    {
        $user = $request->user();
        abort_if(! $user || $user->is_blocked, 403, 'Доступ заборонено');
        abort_if($roles && ! $user->hasRole(...$roles), 403, 'Недостатньо прав');
        return $next($request);
    }
}
