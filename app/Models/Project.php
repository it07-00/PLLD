<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;

class Project extends Model
{
    protected $table = 'occ_projects';

    public $timestamps = false;

    protected $hidden = ['rules'];

    public function scopeVisibleTo(Builder $query, User $user): Builder
    {
        return $query->when(! $user->isAdmin(), fn ($q) => $q->whereIn('id',
            fn ($sub) => $sub->select('project')->from('occ_members')->where('user_id', $user->id)));
    }

    public function jobs()
    {
        return $this->hasMany(Assessment::class, 'project');
    }

    public function workers()
    {
        return $this->hasMany(Worker::class, 'project');
    }
}
