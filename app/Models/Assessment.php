<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Assessment extends Model
{
    protected $table = 'occ_jobs';

    public $timestamps = false;

    protected $hidden = ['rules'];

    protected $casts = ['result' => 'array'];

    public function projectInfo()
    {
        return $this->belongsTo(Project::class, 'project');
    }

    public function workers()
    {
        return $this->hasMany(Worker::class, 'job');
    }
}
