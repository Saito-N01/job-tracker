<?php

namespace App\Http\Resources;

use App\Models\Reminder;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin Reminder */
class ReminderResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'kind' => $this->kind,
            'target_at' => $this->target_at,
            'read_at' => $this->read_at,
            'application_id' => $this->schedule->application_id,
            'company_name' => $this->schedule->application->company_name,
            'schedule_title' => $this->schedule->title,
        ];
    }
}
