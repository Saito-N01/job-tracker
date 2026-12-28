<?php

namespace App\Http\Resources;

use App\Enums\Status;
use App\Models\Application;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin Application */
class ApplicationResource extends JsonResource
{
    /** 1件の詳細。一覧と違い、取り消した分も含む全履歴と、全予定を付ける。 */
    public static function detail(Application $application): self
    {
        return self::make($application->load(['activeHistories', 'nextSchedule', 'histories', 'schedules']));
    }

    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'company_name' => $this->company_name,
            'position' => $this->position,
            'job_url' => $this->job_url,
            'source' => $this->source,
            'employee_count' => $this->employee_count,
            'salary_min' => $this->salary_min,
            'salary_max' => $this->salary_max,
            'location' => $this->location,
            'work_style' => $this->work_style,
            'employment_type' => $this->employment_type,
            'annual_holidays' => $this->annual_holidays,
            'overtime_hours' => $this->overtime_hours,
            'tech_stack' => $this->tech_stack,
            'interest_level' => $this->interest_level,
            'pros' => $this->pros,
            'cons' => $this->cons,
            'memo' => $this->memo,
            'status' => $this->status,
            'closed_reason' => $this->closed_reason,
            'reached_status' => $this->reachedStatus(),
            'latest_history_id' => $this->activeHistories->last()->id,
            // 終了した応募に残っている予定は、もう行わないため「次」として出さない。
            'next_schedule' => $this->status !== Status::Closed && $this->nextSchedule
                ? ScheduleResource::make($this->nextSchedule)
                : null,
            'created_at' => $this->created_at,
            'updated_at' => $this->updated_at,
            'histories' => StatusHistoryResource::collection($this->whenLoaded('histories')),
            'schedules' => ScheduleResource::collection($this->whenLoaded('schedules')),
        ];
    }
}
