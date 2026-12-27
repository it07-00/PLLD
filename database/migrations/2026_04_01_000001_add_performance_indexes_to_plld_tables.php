<?php

declare(strict_types=1);

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * @var array<string, array<string, list<string>>>
     */
    private const INDEXES = [
        'occ_members' => [
            'occ_members_user_role_idx' => ['user_id', 'role'],
        ],
        'occ_jobs' => [
            'occ_jobs_project_state_idx' => ['project', 'state'],
        ],
        'occ_workers' => [
            'occ_workers_project_job_shift_idx' => ['project', 'job', 'shift'],
        ],
        'occ_surveys' => [
            'occ_surveys_done_modified_idx' => ['done', 'modified'],
        ],
        'occ_audit' => [
            'occ_audit_op_created_idx' => ['op', 'created'],
        ],
    ];

    public function up(): void
    {
        foreach (self::INDEXES as $table => $definitions) {
            if (! Schema::hasTable($table)) {
                continue;
            }

            foreach ($definitions as $indexName => $columns) {
                if (! Schema::hasIndex($table, $indexName)) {
                    Schema::table($table, function (Blueprint $blueprint) use ($columns, $indexName): void {
                        $blueprint->index($columns, $indexName);
                    });
                }
            }
        }
    }

    public function down(): void
    {
        foreach (self::INDEXES as $table => $definitions) {
            if (! Schema::hasTable($table)) {
                continue;
            }

            foreach (array_keys($definitions) as $indexName) {
                if (Schema::hasIndex($table, $indexName)) {
                    Schema::table($table, function (Blueprint $blueprint) use ($indexName): void {
                        $blueprint->dropIndex($indexName);
                    });
                }
            }
        }
    }
};
