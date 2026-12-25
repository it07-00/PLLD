<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Survey extends Model
{
    protected $table = 'occ_surveys';

    protected $primaryKey = 'worker';

    public $timestamps = false;

    public $incrementing = false;

    protected $casts = ['payload' => 'array', 'done' => 'boolean'];
}
