<?php

declare(strict_types=1);

use App\Domain\Occupation\ProjectService;
use App\Models\User;
use Illuminate\Contracts\Console\Kernel;
use Illuminate\Support\Facades\DB;

require __DIR__.'/../../vendor/autoload.php';
$app = require __DIR__.'/../../bootstrap/app.php';
$app->make(Kernel::class)->bootstrap();

if (! $app->environment('testing') || DB::getDatabaseName() !== 'plld_trial'
    || DB::connection()->getConfig('host') !== '127.0.0.1'
    || realpath(DB::selectOne('SELECT @@datadir AS folder')->folder) !== realpath(getenv('TRIAL_FOLDER'))) {
    throw new RuntimeException('Expected an isolated trial server');
}

$actor = User::where('username', 'trial.admin')->firstOrFail();
$project = (int) DB::table('occ_projects')->min('id');
$jobs = DB::table('occ_jobs')->where('project', $project);
$workers = DB::table('occ_workers')->where('project', $project);
if ($argv[1] === 'populate') {
    $template = (array) $jobs->first();
    unset($template['id']);
    $template['state'] = 'draft';
    $template['result'] = null;
    for ($i = $jobs->count(); $i < 300; $i++) {
        DB::table('occ_jobs')->insert(['name' => "QA $i"] + $template);
    }
    $ids = $jobs->where('name', 'like', 'QA %')->pluck('id')->all();
    $rows = [];
    for ($i = $workers->count(); $i < 5000; $i++) {
        $rows[] = ['project' => $project, 'job' => $ids[$i % count($ids)], 'code' => "QA$i",
            'name' => "QA $i", 'shift' => 'Sáng', 'minutes' => 480];
    }
    foreach (array_chunk($rows, 250) as $chunk) {
        DB::table('occ_workers')->insert($chunk);
    }

    exit;
}

$start = hrtime(true);
$op = $argv[1];
$data = (new ProjectService(DB::connection()))->execute($actor, compact('op', 'project'));
if (count($data['jobs']) !== 300 || $workers->count() !== 5000) {
    throw new RuntimeException('Incomplete response');
}
echo round((hrtime(true) - $start) / 1e6);
