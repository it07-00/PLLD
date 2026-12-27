<?php

declare(strict_types=1);

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * @property int $worker
 * @property int $revision
 * @property bool $done
 * @property int $b_count
 * @property int $c_count
 * @property string|null $missing
 * @property array<string, mixed> $payload
 * @property int|null $author
 * @property string|null $modified
 */
class Survey extends Model
{
    public $timestamps = false;

    public $incrementing = false;

    protected $table = 'occ_surveys';

    protected $primaryKey = 'worker';

    protected $casts = [
        'payload' => 'array',
        'done' => 'boolean',
    ];

    /**
     * @return BelongsTo<Worker, $this>
     */
    public function workerInfo(): BelongsTo
    {
        return $this->belongsTo(Worker::class, 'worker');
    }
}
