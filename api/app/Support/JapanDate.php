<?php

namespace App\Support;

use Carbon\CarbonImmutable;

class JapanDate
{
    /**
     * 日本時間で今日から $days 日後の 0:00 を、DBと比べられるようUTCで返す。
     */
    public static function startOfDay(int $days = 0): CarbonImmutable
    {
        return CarbonImmutable::today('Asia/Tokyo')->addDays($days)->utc();
    }
}
