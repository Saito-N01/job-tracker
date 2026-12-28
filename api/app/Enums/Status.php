<?php

namespace App\Enums;

enum Status: string
{
    case Considering = 'considering';
    case Screening = 'screening';
    case Interviewing = 'interviewing';
    case Offered = 'offered';
    case Closed = 'closed';

    /** 選考がどこまで進んだか。終了は段階ではないため null を返す。 */
    public function stage(): ?int
    {
        return match ($this) {
            self::Considering => 0,
            self::Screening => 1,
            self::Interviewing => 2,
            self::Offered => 3,
            self::Closed => null,
        };
    }
}
