<?php

declare(strict_types=1);

namespace App\Domain\Occupation;

use DomainException;

final class BandMatchException extends DomainException
{
    /**
     * @param  list<int>  $matches
     */
    public function __construct(
        public readonly BandMatchStatus $bandStatus,
        public readonly array $matches,
        string $message,
        int $status = 422,
    ) {
        parent::__construct($message, $status);
    }
}
