<?php
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware) {
        $middleware->alias(['role' => \App\Http\Middleware\EnsureRole::class, 'bust' => \App\Http\Middleware\BustProfileCache::class, 'public.cache' => \App\Http\Middleware\PublicCache::class]);
        // гості з API: JSON 401 (Accept: application/json) або редірект на /join, але НІКОЛИ не route('login')
        $middleware->redirectGuestsTo(fn (\Illuminate\Http\Request $request) => $request->expectsJson() ? null : '/join');
    })
    ->withExceptions(function (Exceptions $exceptions) {
        // API без токена має відповідати 401 JSON, а не редіректити на неіснуючий route('login')
        $exceptions->render(function (\Illuminate\Auth\AuthenticationException $e, \Illuminate\Http\Request $request) {
            if ($request->is('api/*')) {
                return response()->json(['message' => 'Unauthenticated.'], 401);
            }
        });
    })->create();
