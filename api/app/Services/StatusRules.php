<?php

namespace App\Services;

use App\Enums\ClosedReason;
use App\Enums\Status;

class StatusRules
{
    /**
     * 進める先。書類選考や面接がない会社もあるため、飛び越して進める。
     *
     * @return list<Status>
     */
    public static function targets(Status $from): array
    {
        return match ($from) {
            Status::Considering => [Status::Screening, Status::Interviewing, Status::Offered, Status::Closed],
            Status::Screening => [Status::Interviewing, Status::Offered, Status::Closed],
            Status::Interviewing => [Status::Offered, Status::Closed],
            Status::Offered => [Status::Closed],
            Status::Closed => [],
        };
    }

    /**
     * 終了するときに選べる理由。
     *
     * @return list<ClosedReason>
     */
    public static function reasons(Status $from): array
    {
        return match ($from) {
            Status::Considering => [ClosedReason::Withdrawn],
            Status::Screening, Status::Interviewing => [ClosedReason::Rejected, ClosedReason::Withdrawn],
            Status::Offered => [ClosedReason::Declined],
            Status::Closed => [],
        };
    }
}
