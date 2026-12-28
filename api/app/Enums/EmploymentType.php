<?php

namespace App\Enums;

enum EmploymentType: string
{
    case FullTime = 'full_time';
    case Contract = 'contract';
    case Dispatch = 'dispatch';
    case Other = 'other';
}
