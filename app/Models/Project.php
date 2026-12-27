<?php

declare(strict_types=1);

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * @property int $id
 * @property string $company
 * @property string $name
 * @property string $agency
 * @property string $rules
 * @property int $revision
 */
class Project extends Model
{
    public $timestamps = false;

    protected $table = 'occ_projects';

    protected $hidden = ['rules'];

    /**
     * @param  Builder<Project>  $query
     * @return Builder<Project>
     */
    public function scopeVisibleTo(Builder $query, User $user): Builder
    {
        return $query->when(! $user->isAdmin(), static fn (Builder $q): Builder => $q->whereIn(
            'id',
            static fn ($sub) => $sub->select('project')->from('occ_members')->where('user_id', $user->id),
        ));
    }

    /**
     * @return HasMany<Assessment, $this>
     */
    public function jobs(): HasMany
    {
        return $this->hasMany(Assessment::class, 'project');
    }

    /**
     * @return HasMany<Worker, $this>
     */
    public function workers(): HasMany
    {
        return $this->hasMany(Worker::class, 'project');
    }
}
