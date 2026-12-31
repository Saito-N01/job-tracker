<?php

namespace App\Http\Controllers;

use App\Services\CalendarFeed;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

class CalendarFeedController extends Controller
{
    public function __construct(private CalendarFeed $feed) {}

    public function show(Request $request): JsonResponse
    {
        return response()->json(['created_at' => $request->user()->calendar_token_created_at]);
    }

    /** 発行と作り直し。 */
    public function store(Request $request): JsonResponse
    {
        $token = $this->feed->issue($request->user());

        return response()->json([
            // リクエストの Host は偽の値にできるため、設定した公開先から作る。
            'url' => config('app.url')."/api/calendar/{$token}.ics",
            'created_at' => $request->user()->calendar_token_created_at,
        ], 201)->header('Cache-Control', 'no-store');
    }

    public function destroy(Request $request): Response
    {
        $this->feed->stop($request->user());

        return response()->noContent();
    }

    /** 外部のカレンダーが読む。ログインの代わりに、URLの文字列で利用者を決める。 */
    public function calendar(#[\SensitiveParameter] string $token): Response
    {
        $user = $this->feed->findUser($token);
        abort_if($user === null, 404);

        return response($this->feed->render($user), 200, [
            'Content-Type' => 'text/calendar; charset=utf-8',
            'Cache-Control' => 'no-store',
        ]);
    }
}
