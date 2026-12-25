<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

// Adopt installations predating Laravel, including their original IDs, history and password hashes.
return new class extends Migration
{
    public function up(): void
    {
        $this->adopt('plld_records', function (Blueprint $t) {
            $t->string('id', 128);
            $t->char('record_date', 10);
            $t->string('record_time', 10)->default('');
            $t->string('company_name', 255)->default('');
            $t->string('worker_name', 255)->default('');
            $t->longText('payload');
            $t->string('updated_at', 40);
            $t->string('deleted_at', 40)->nullable();
            $t->string('device_id', 128)->default('');
            $t->unsignedBigInteger('server_updated_ms');
            $t->primary(['id']);
            $t->index(['server_updated_ms']);
            $t->index(['company_name', 'record_date']);
        }, ['id', 'record_date', 'record_time', 'company_name', 'worker_name', 'payload', 'updated_at', 'deleted_at', 'device_id', 'server_updated_ms']);
        $this->adopt('plld_settings', function (Blueprint $t) {
            $t->string('id', 64);
            $t->longText('payload');
            $t->string('updated_at', 40);
            $t->unsignedBigInteger('server_updated_ms');
            $t->primary(['id']);
        }, ['id', 'payload', 'updated_at', 'server_updated_ms']);
        $this->adopt('plld_users', function (Blueprint $t) {
            $t->increments('id');
            $t->string('username', 64);
            $t->string('full_name', 128)->default('');
            $t->string('password_hash', 255);
            $t->enum('role', ['admin', 'staff'])->default('staff');
            $t->boolean('is_active')->default(1);
            $t->timestamp('created_at')->useCurrent();
            $t->unique(['username']);
        }, ['id', 'username', 'full_name', 'password_hash', 'role', 'is_active', 'created_at']);
        $this->adopt('occ_projects', function (Blueprint $t) {
            $t->increments('id');
            $t->string('company', 180);
            $t->string('name', 180);
            $t->string('agency', 200);
            $t->longText('rules');
            $t->integer('revision')->default(1);
            $t->unique(['company', 'name']);
        }, ['id', 'company', 'name', 'agency', 'rules', 'revision']);
        $this->adopt('occ_members', function (Blueprint $t) {
            $t->unsignedInteger('project');
            $t->unsignedInteger('user_id');
            $t->string('role', 24);
            $t->primary(['project', 'user_id']);
            $t->foreign(['project'])->references(['id'])->on('occ_projects');
            $t->foreign(['user_id'])->references(['id'])->on('plld_users');
        }, ['project', 'user_id', 'role']);
        $this->adopt('occ_jobs', function (Blueprint $t) {
            $t->increments('id');
            $t->unsignedInteger('project');
            $t->string('factory', 140);
            $t->string('department', 140);
            $t->string('name', 140);
            $t->string('site', 140);
            $t->integer('population');
            $t->decimal('margin', 6, 3);
            $t->text('basis');
            $t->longText('rules');
            $t->integer('revision')->default(1);
            $t->string('state', 24)->default('draft');
            $t->longText('result')->nullable();
            $t->unique(['project', 'factory', 'department', 'name', 'site']);
            $t->unique(['project', 'id']);
            $t->foreign(['project'])->references(['id'])->on('occ_projects');
        }, ['id', 'project', 'factory', 'department', 'name', 'site', 'population', 'margin', 'basis', 'rules', 'revision', 'state', 'result']);
        $this->adopt('occ_positions', function (Blueprint $t) {
            $t->increments('id');
            $t->unsignedInteger('job');
            $t->string('name', 140);
            $t->unique(['job', 'name']);
            $t->unique(['job', 'id']);
            $t->foreign(['job'])->references(['id'])->on('occ_jobs');
        }, ['id', 'job', 'name']);
        $this->adopt('occ_workers', function (Blueprint $t) {
            $t->increments('id');
            $t->unsignedInteger('job');
            $t->unsignedInteger('project');
            $t->string('code', 64);
            $t->string('name', 160);
            $t->string('shift', 64);
            $t->integer('minutes');
            $t->unique(['project', 'code']);
            $t->unique(['job', 'id']);
            $t->foreign(['project', 'job'])->references(['project', 'id'])->on('occ_jobs');
        }, ['id', 'job', 'project', 'code', 'name', 'shift', 'minutes']);
        $this->adopt('occ_surveys', function (Blueprint $t) {
            $t->unsignedInteger('worker')->primary();
            $t->integer('revision')->default(0);
            $t->boolean('done')->default(0);
            $t->integer('b_count')->default(0);
            $t->integer('c_count')->default(0);
            $t->text('missing')->nullable();
            $t->longText('payload');
            $t->unsignedInteger('author')->nullable();
            $t->dateTime('modified')->nullable();
            $t->foreign(['worker'])->references(['id'])->on('occ_workers');
            $t->foreign(['author'])->references(['id'])->on('plld_users');
        }, ['worker', 'revision', 'done', 'b_count', 'c_count', 'missing', 'payload', 'author', 'modified']);
        $this->adopt('occ_photos', function (Blueprint $t) {
            $t->increments('id');
            $t->unsignedInteger('worker');
            $t->string('code', 40);
            $t->binary('image');
            $t->foreign(['worker'])->references(['worker'])->on('occ_surveys');
        }, ['id', 'worker', 'code', 'image']);
        $this->adopt('occ_measures', function (Blueprint $t) {
            $t->increments('id');
            $t->unsignedInteger('job');
            $t->unsignedInteger('position_id');
            $t->string('shift', 64);
            $t->string('code', 40);
            $t->dateTime('measured');
            $t->text('payload');
            $t->unique(['job', 'position_id', 'shift', 'code', 'measured']);
            $t->foreign(['job', 'position_id'])->references(['job', 'id'])->on('occ_positions');
        }, ['id', 'job', 'position_id', 'shift', 'code', 'measured', 'payload']);
        $this->adopt('occ_exposures', function (Blueprint $t) {
            $t->unsignedInteger('job');
            $t->unsignedInteger('worker');
            $t->unsignedInteger('position_id');
            $t->integer('minutes');
            $t->text('basis');
            $t->primary(['worker', 'position_id']);
            $t->foreign(['job', 'worker'])->references(['job', 'id'])->on('occ_workers');
            $t->foreign(['job', 'position_id'])->references(['job', 'id'])->on('occ_positions');
        }, ['job', 'worker', 'position_id', 'minutes', 'basis']);
        $this->adopt('occ_audit', function (Blueprint $t) {
            $t->bigIncrements('id');
            $t->unsignedInteger('project');
            $t->unsignedInteger('job')->nullable();
            $t->unsignedInteger('worker')->nullable();
            $t->unsignedInteger('actor');
            $t->string('op', 32);
            $t->dateTime('created');
            $t->longText('payload');
            $t->index(['project', 'id']);
            $t->index(['worker', 'id']);
            $t->foreign(['project'])->references(['id'])->on('occ_projects');
            $t->foreign(['job'])->references(['id'])->on('occ_jobs');
            $t->foreign(['actor'])->references(['id'])->on('plld_users');
        }, ['id', 'project', 'job', 'worker', 'actor', 'op', 'created', 'payload']);
        if (Schema::getConnection()->getDriverName() === 'mysql' && Schema::getColumnType('occ_photos', 'image') === 'blob') {
            Schema::getConnection()->statement('ALTER TABLE occ_photos MODIFY image MEDIUMBLOB NOT NULL');
        }
    }

    private function adopt(string $name, Closure $create, array $columns): void
    {
        if (! Schema::hasTable($name)) {
            Schema::create($name, $create);
        } elseif (! Schema::hasColumns($name, $columns)) {
            $missing = array_diff($columns, Schema::getColumnListing($name));
            throw new RuntimeException('Bảng '.$name.' thiếu cột '.implode(', ', $missing).'. Kiểm tra bản sao trước khi nâng cấp.');
        }
    }

    public function down(): void
    {
        // Existing business tables must survive a rollback.
    }
};
