<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Audit extends Model
{
    protected $table = 'occ_audit';

    public $timestamps = false;

    protected $hidden = ['payload'];

    public function author()
    {
        return $this->belongsTo(User::class, 'actor');
    }

    public function projectInfo()
    {
        return $this->belongsTo(Project::class, 'project');
    }
}
