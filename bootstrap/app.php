<?php

use App\Http\Middleware\AskForFeedback;
use App\Http\Middleware\EnsureAccountNotExpired;
use App\Http\Middleware\EnsureBuyerNotBanned;
use App\Http\Middleware\EnsurePasswordChanged;
use App\Http\Middleware\EnsurePicketAccess;
use App\Http\Middleware\EnsureSellerNotBanned;
use App\Http\Middleware\EnsureUserNotPermanentlyBanned;
use App\Http\Middleware\HandleInertiaRequests;
use App\Http\Middleware\SecurityHeaders;
use App\Support\AuthRedirect;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Middleware\AddLinkHeadersForPreloadedAssets;
use Illuminate\Http\Request;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        commands: __DIR__.'/../routes/console.php',
        channels: __DIR__.'/../routes/channels.php',
        health: '/up',
    )
    ->withCommands([
        __DIR__.'/../app/Console/Commands',
    ])
    ->withMiddleware(function (Middleware $middleware): void {
        $middleware->encryptCookies(except: ['sidebar_state']);

        // The default is the admin dashboard, which is forbidden for everyone else.
        $middleware->redirectUsersTo(fn (Request $request) => AuthRedirect::path($request->user()));

        $middleware->alias([
            'buyer.not-banned' => EnsureBuyerNotBanned::class,
            'seller.not-banned' => EnsureSellerNotBanned::class,
            'picket.access' => EnsurePicketAccess::class,
        ]);

        $middleware->web(append: [
            EnsureUserNotPermanentlyBanned::class,
            EnsureAccountNotExpired::class,
            EnsurePasswordChanged::class,
            HandleInertiaRequests::class,
            AskForFeedback::class,
            AddLinkHeadersForPreloadedAssets::class,
            SecurityHeaders::class,
        ]);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $exceptions->shouldRenderJsonWhen(
            fn (Request $request) => $request->is('api/*', 'feedback', 'feedback/*'),
        );
    })->create();
