<?php

namespace App\Http\Middleware;

use App\Support\FeedbackPrompts;
use Closure;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Symfony\Component\HttpFoundation\Response;

/**
 * After an activity succeeds, sometimes asks what the app was like to use.
 */
class AskForFeedback
{
    /**
     * @param  Closure(Request): (Response)  $next
     */
    public function handle(Request $request, Closure $next): Response
    {
        $response = $next($request);
        $user = $request->user();
        $route = $request->route()?->getName();

        if ($user === null
            || $request->isMethodSafe()
            || ! $request->hasHeader('X-Inertia')
            || ! $response->isRedirection()
            || $request->session()->has('errors')
            || $request->session()->has('error')) {
            return $response;
        }

        $question = FeedbackPrompts::ask($user, $route);

        if ($question !== null) {
            Inertia::flash('feedbackPrompt', ['trigger' => $route, 'question' => $question]);
        }

        return $response;
    }
}
