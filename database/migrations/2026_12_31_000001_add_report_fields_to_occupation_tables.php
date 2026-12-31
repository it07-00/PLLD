<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('occ_projects', function (Blueprint $table) {
            if (! Schema::hasColumn('occ_projects', 'report_number')) {
                $table->string('report_number', 80)->default('');
            }
            if (! Schema::hasColumn('occ_projects', 'company_rep')) {
                $table->string('company_rep', 160)->default('');
            }
            if (! Schema::hasColumn('occ_projects', 'company_rep_title')) {
                $table->string('company_rep_title', 120)->default('');
            }
            if (! Schema::hasColumn('occ_projects', 'company_address')) {
                $table->string('company_address', 300)->default('');
            }
            if (! Schema::hasColumn('occ_projects', 'survey_dates')) {
                $table->string('survey_dates', 180)->default('');
            }
            if (! Schema::hasColumn('occ_projects', 'agency_rep')) {
                $table->string('agency_rep', 160)->default('Ông NGUYỄN VĂN THÀNH');
            }
            if (! Schema::hasColumn('occ_projects', 'agency_rep_title')) {
                $table->string('agency_rep_title', 120)->default('Giám đốc');
            }
            if (! Schema::hasColumn('occ_projects', 'agency_address')) {
                $table->string('agency_address', 300)->default('180/40 Nguyễn Hữu Cảnh, Phường Thạnh Mỹ Tây, Thành phố Hồ Chí Minh, Việt Nam.');
            }
            if (! Schema::hasColumn('occ_projects', 'agency_phone')) {
                $table->string('agency_phone', 60)->default('0915 549 148');
            }
        });

        Schema::table('occ_jobs', function (Blueprint $table) {
            if (! Schema::hasColumn('occ_jobs', 'description')) {
                $table->text('description')->nullable();
            }
            if (! Schema::hasColumn('occ_jobs', 'characteristics')) {
                $table->text('characteristics')->nullable();
            }
        });
    }

    public function down(): void
    {
        Schema::table('occ_projects', function (Blueprint $table) {
            $columns = array_filter([
                'report_number',
                'company_rep',
                'company_rep_title',
                'company_address',
                'survey_dates',
                'agency_rep',
                'agency_rep_title',
                'agency_address',
                'agency_phone',
            ], static fn (string $col): bool => Schema::hasColumn('occ_projects', $col));
            if ($columns !== []) {
                $table->dropColumn($columns);
            }
        });

        Schema::table('occ_jobs', function (Blueprint $table) {
            $columns = array_filter([
                'description',
                'characteristics',
            ], static fn (string $col): bool => Schema::hasColumn('occ_jobs', $col));
            if ($columns !== []) {
                $table->dropColumn($columns);
            }
        });
    }
};
