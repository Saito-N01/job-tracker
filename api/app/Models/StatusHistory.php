<?php

namespace App\Models;

use App\Enums\ClosedReason;
use App\Enums\Status;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;

#[Fillable(['from_status', 'to_status', 'closed_reason', 'changed_at', 'reverted_at'])]
class StatusHistory extends Model
{
    /** @return array<string, string> */
    protected function casts(): array
    {
        return [
            'from_status' => Status::class,
            'to_status' => Status::class,
            'closed_reason' => ClosedReason::class,
            'changed_at' => 'datetime',
            'reverted_at' => 'datetime',
        ];
    }
}
