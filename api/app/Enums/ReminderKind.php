<?php

namespace App\Enums;

enum ReminderKind: string
{
    case ThreeDays = 'three_days';
    case Today = 'today';

    /** 予定の何日前に通知するか。 */
    public function daysBefore(): int
    {
        return match ($this) {
            self::ThreeDays => 3,
            self::Today => 0,
        };
    }
}
