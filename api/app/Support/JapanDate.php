<?php

namespace App\Support;

use Carbon\CarbonImmutable;

class JapanDate
{
    /**
     * 日本時間で今日から $days 日後の 0:00 を、DBと比べられるようUTCで返す。
     * $now を渡すと、その時点の「今日」から数える。
     */
    public static function startOfDay(int $days = 0, ?CarbonImmutable $now = null): CarbonImmutable
    {
        return ($now ?? CarbonImmutable::now())->setTimezone('Asia/Tokyo')->startOfDay()->addDays($days)->utc();
    }
}
