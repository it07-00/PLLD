<?php

namespace App\Filament\Resources;

use Filament\Resources\Pages\ListRecords;

final class ListAudit extends ListRecords
{
    protected static string $resource = AuditResource::class;
}
