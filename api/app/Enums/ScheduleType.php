<?php

namespace App\Enums;

enum ScheduleType: string
{
    case Casual = 'casual';
    case Interview = 'interview';
    case Test = 'test';
    case Deadline = 'deadline';
    case Other = 'other';
}
