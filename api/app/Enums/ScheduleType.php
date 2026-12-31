<?php

namespace App\Enums;

enum ScheduleType: string
{
    case Casual = 'casual';
    case Interview = 'interview';
    case Test = 'test';
    case Deadline = 'deadline';
    case Other = 'other';

    /** 画面の外(カレンダー)に出す名前。画面の labels.ts と同じにする。 */
    public function label(): string
    {
        return match ($this) {
            self::Casual => 'カジュアル面談',
            self::Interview => '面接',
            self::Test => '試験・検査',
            self::Deadline => '期限',
            self::Other => 'その他',
        };
    }
}
