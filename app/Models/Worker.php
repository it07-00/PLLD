<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Worker extends Model
{
    protected $table = 'occ_workers';

    public $timestamps = false;

    public function survey()
    {
        return $this->hasOne(Survey::class, 'worker');
    }
}
