<?php

namespace App\Enums;

enum ClosedReason: string
{
    case Rejected = 'rejected';
    case Withdrawn = 'withdrawn';
    case Declined = 'declined';
}
