<?php

namespace App\Http\Controllers;

use App\Http\Requests\ScheduleRequest;
use App\Http\Resources\ScheduleResource;
use App\Models\Application;
use App\Models\Schedule;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Response;

class ScheduleController extends Controller
{
    public function store(ScheduleRequest $request, Application $application): JsonResponse
    {
        $schedule = $application->schedules()->create($request->toAttributes());

        return ScheduleResource::make($schedule)->response()->setStatusCode(201);
    }

    public function update(ScheduleRequest $request, Schedule $schedule): ScheduleResource
    {
        $schedule->update($request->toAttributes($schedule));

        return ScheduleResource::make($schedule);
    }

    public function destroy(Schedule $schedule): Response
    {
        $schedule->delete();

        return response()->noContent();
    }
}
