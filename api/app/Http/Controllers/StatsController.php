<?php

namespace App\Http\Controllers;

use App\Enums\Status;
use App\Models\Application;
use App\Services\StatsService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class StatsController extends Controller
{
    public function __invoke(Request $request, StatsService $stats): JsonResponse
    {
        $rows = $request->user()->applications()
            // 長いメモなどは使わないため、必要な列だけを読む。
            ->select(['id', 'company_name', 'status', 'closed_reason'])
            ->with('activeHistories')
            ->orderByDesc('updated_at')
            ->orderByDesc('id')
            ->get()
            ->toBase()
            ->map(fn (Application $application) => [
                'id' => $application->id,
                'company_name' => $application->company_name,
                'status' => $application->status,
                'closed_reason' => $application->closed_reason,
                'screening' => $stats->judge($application, Status::Screening),
                'interviewing' => $stats->judge($application, Status::Interviewing),
            ]);

        return response()->json([
            'screening' => $stats->summarize($rows->pluck('screening')),
            'interviewing' => $stats->summarize($rows->pluck('interviewing')),
            'rows' => $rows,
        ]);
    }
}
