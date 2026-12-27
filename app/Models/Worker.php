<?php

declare(strict_types=1);

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasOne;

/**
 * @property int $id
 * @property int $job
 * @property int $project
 * @property string $code
 * @property string $name
 * @property string $shift
 * @property int $minutes
 */
class Worker extends Model
{
    public $timestamps = false;

    protected $table = 'occ_workers';

    /**
     * @return BelongsTo<Assessment, $this>
     */
    public function assessment(): BelongsTo
    {
        return $this->belongsTo(Assessment::class, 'job');
    }

    /**
     * @return HasOne<Survey, $this>
     */
    public function survey(): HasOne
    {
        return $this->hasOne(Survey::class, 'worker');
    }
}
