<?php

namespace App\Support;

use Carbon\CarbonImmutable;
use Carbon\CarbonInterface;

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

    /** 2つの日時が、日本時間で同じ日かを調べる。 */
    public static function isSameDay(CarbonInterface $a, CarbonInterface $b): bool
    {
        return $a->toImmutable()->setTimezone('Asia/Tokyo')->toDateString()
            === $b->toImmutable()->setTimezone('Asia/Tokyo')->toDateString();
    }
}
