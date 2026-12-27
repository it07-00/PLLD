<?php

declare(strict_types=1);

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * @property int $id
 * @property int $project
 * @property string $factory
 * @property string $department
 * @property string $name
 * @property string $site
 * @property int $population
 * @property string $margin
 * @property string $basis
 * @property string $rules
 * @property int $revision
 * @property string $state
 * @property array<string, mixed>|null $result
 */
class Assessment extends Model
{
    public $timestamps = false;

    protected $table = 'occ_jobs';

    protected $hidden = ['rules'];

    protected $casts = ['result' => 'array'];

    /**
     * @return BelongsTo<Project, $this>
     */
    public function projectInfo(): BelongsTo
    {
        return $this->belongsTo(Project::class, 'project');
    }

    /**
     * @return HasMany<Worker, $this>
     */
    public function workers(): HasMany
    {
        return $this->hasMany(Worker::class, 'job');
    }
}
