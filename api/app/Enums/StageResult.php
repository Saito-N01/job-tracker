<?php

namespace App\Enums;

/** 書類や面接など、選考の1段階の結果。 */
enum StageResult: string
{
    case Passed = 'passed';
    case Failed = 'failed';
    case Pending = 'pending';
    /** その段階に進んでいないか、結果が出る前に辞退した。 */
    case Excluded = 'excluded';
}
