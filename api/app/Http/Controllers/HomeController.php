<?php

namespace App\Http\Controllers;

use App\Enums\Status;
use App\Http\Resources\ScheduleResource;
use App\Models\Schedule;
use App\Models\User;
use App\Support\JapanDate;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;

class HomeController extends Controller
{
    private const UPCOMING_DAYS = 7;

    public function __invoke(Request $request): JsonResponse
    {
        return response()->json([
            'upcoming' => $this->upcoming($request),
            'counts' => $this->counts($request->user()),
        ]);
    }

    /** @return Collection<int, array<string, mixed>> */
    private function upcoming(Request $request): Collection
    {
        return $request->user()->schedules()
            ->with('application')
            ->where('applications.status', '!=', Status::Closed)
            ->whereNull('done_at')
            ->where('scheduled_at', '>=', JapanDate::startOfDay())
            ->where('scheduled_at', '<', JapanDate::startOfDay(self::UPCOMING_DAYS))
            ->orderBy('scheduled_at')
            ->orderBy('schedules.id')
            ->get()
            ->toBase()
            ->map(fn (Schedule $schedule) => [
                ...ScheduleResource::make($schedule)->toArray($request),
                'company_name' => $schedule->application->company_name,
                'status' => $schedule->application->status,
            ]);
    }

    /** @return Collection<string, int> */
    private function counts(User $user): Collection
    {
        $counts = $user->applications()->toBase()
            ->groupBy('status')
            ->selectRaw('status, count(*) as total')
            ->pluck('total', 'status');

        // SQLの結果には0件の状態が出てこないため、ここで補う。
        return collect(Status::cases())
            ->mapWithKeys(fn (Status $status) => [$status->value => $counts->get($status->value, 0)]);
    }
}
