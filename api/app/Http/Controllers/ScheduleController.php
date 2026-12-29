<?php

namespace App\Http\Controllers;

use App\Http\Requests\ScheduleRequest;
use App\Http\Resources\ScheduleResource;
use App\Models\Application;
use App\Models\Schedule;
use App\Services\DemoQuota;
use App\Services\ReminderService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\DB;

class ScheduleController extends Controller
{
    public function store(ScheduleRequest $request, Application $application, DemoQuota $quota): JsonResponse
    {
        $schedule = $quota->schedule(
            $request->user(),
            fn () => $application->schedules()->create($request->toAttributes()),
        );

        return ScheduleResource::make($schedule)->response()->setStatusCode(201);
    }

    public function update(ScheduleRequest $request, Schedule $schedule, ReminderService $reminders): ScheduleResource
    {
        $updated = DB::transaction(function () use ($request, $schedule, $reminders) {
            // 変更前の日時と比べるため、同時の変更を待ってから最新の内容を読み直す。
            $locked = Schedule::lockForUpdate()->findOrFail($schedule->id);
            $previous = $locked->scheduled_at;

            $locked->update($request->toAttributes($locked));

            if ($locked->wasChanged('scheduled_at')) {
                $reminders->reschedule($locked, $previous);
            }

            return $locked;
        });

        return ScheduleResource::make($updated);
    }

    public function destroy(Schedule $schedule): Response
    {
        $schedule->delete();

        return response()->noContent();
    }
}
