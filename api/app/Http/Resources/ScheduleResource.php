<?php

namespace App\Http\Resources;

use App\Models\Schedule;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin Schedule */
class ScheduleResource extends JsonResource
{
    /** @return array<string, mixed> */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'application_id' => $this->application_id,
            'type' => $this->type,
            'title' => $this->title,
            'scheduled_at' => $this->scheduled_at,
            'done_at' => $this->done_at,
            'review_memo' => $this->review_memo,
        ];
    }
}
