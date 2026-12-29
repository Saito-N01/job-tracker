<?php

namespace App\Http\Controllers;

use App\Http\Resources\ReminderResource;
use App\Models\Reminder;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;

class ReminderController extends Controller
{
    private const LIMIT = 50;

    public function index(Request $request): AnonymousResourceCollection
    {
        $reminders = $request->user()->reminders()
            ->with('schedule.application')
            // 未読を先にし、件数だけ残って一覧に出ない未読を作らない。
            ->orderByRaw('read_at is null desc')
            ->orderByDesc('id')
            ->limit(self::LIMIT)
            ->get();

        return ReminderResource::collection($reminders)->additional([
            'unread_count' => $request->user()->reminders()->whereNull('read_at')->count(),
        ]);
    }

    public function read(Reminder $reminder): Response
    {
        // 既読のものをもう一度送っても、最初に読んだ日時を残す。
        if ($reminder->read_at === null) {
            $reminder->update(['read_at' => now()]);
        }

        return response()->noContent();
    }
}
