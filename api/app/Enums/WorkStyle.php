<?php

namespace App\Enums;

enum WorkStyle: string
{
    case Onsite = 'onsite';
    case Hybrid = 'hybrid';
    case Remote = 'remote';
}
