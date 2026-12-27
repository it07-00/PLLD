<?php

declare(strict_types=1);

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * @property int $id
 * @property int $project
 * @property int|null $job
 * @property int|null $worker
 * @property int $actor
 * @property string $op
 * @property string $created
 * @property string $payload
 */
class Audit extends Model
{
    public $timestamps = false;

    protected $table = 'occ_audit';

    protected $hidden = ['payload'];

    /**
     * @return BelongsTo<User, $this>
     */
    public function author(): BelongsTo
    {
        return $this->belongsTo(User::class, 'actor');
    }

    /**
     * @return BelongsTo<Project, $this>
     */
    public function projectInfo(): BelongsTo
    {
        return $this->belongsTo(Project::class, 'project');
    }
}
