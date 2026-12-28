<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class RequireSession
{
    /**
     * Sanctum は、自分の画面からのリクエストでだけセッションを始める。
     * それ以外は、利用者を保存したりログインさせたりする前に断る。
     */
    public function handle(Request $request, Closure $next): Response
    {
        abort_unless($request->hasSession(), 403, 'この画面からは利用できません。');

        return $next($request);
    }
}
