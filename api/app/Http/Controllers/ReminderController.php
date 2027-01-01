<?php

namespace App\Http\Controllers;

use App\Enums\Status;
use App\Http\Resources\ReminderResource;
use App\Models\Reminder;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Http\Response;

class ReminderController extends Controller
{
    private const LIMIT = 50;

    public function index(Request $request): AnonymousResourceCollection
    {
        // 既読は返さないが、行は残す。消すと、毎朝の処理がもう一度動いたときに同じ通知を作ってしまう。
        $unread = $request->user()->reminders()->whereNull('read_at')
            // 完了した予定と終了した応募先は、もう知らせなくてよい。元に戻せば、また出る。
            ->whereHas('schedule', fn (Builder $query) => $query
                ->whereNull('done_at')
                ->whereHas('application', fn (Builder $query) => $query->whereNot('status', Status::Closed)));

        $reminders = $unread->clone()
            ->with('schedule.application')
            // 上限を超えて出ない分も、先のものを既読にすれば出てくる。
            ->orderByDesc('id')
            ->limit(self::LIMIT)
            ->get();

        return ReminderResource::collection($reminders)->additional([
            'unread_count' => $unread->count(),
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
