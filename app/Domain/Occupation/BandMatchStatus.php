<?php

declare(strict_types=1);

namespace App\Domain\Occupation;

enum BandMatchStatus: string
{
    case VALID = 'VALID';
    case GAP = 'GAP';
    case OVERLAP = 'OVERLAP';
}
