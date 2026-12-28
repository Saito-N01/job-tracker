<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('applications', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('company_name', 100);
            $table->string('position', 100);
            $table->string('job_url', 2000)->nullable();
            $table->string('source', 50)->nullable();
            $table->unsignedInteger('employee_count')->nullable();
            // 年収の単位は万円。
            $table->unsignedInteger('salary_min')->nullable();
            $table->unsignedInteger('salary_max')->nullable();
            $table->string('location', 100)->nullable();
            $table->string('work_style', 20)->nullable();
            $table->string('employment_type', 20)->nullable();
            $table->unsignedInteger('annual_holidays')->nullable();
            $table->unsignedInteger('overtime_hours')->nullable();
            $table->text('tech_stack')->nullable();
            $table->unsignedTinyInteger('interest_level')->nullable();
            $table->text('pros')->nullable();
            $table->text('cons')->nullable();
            $table->string('status', 20);
            $table->string('closed_reason', 20)->nullable();
            $table->text('memo')->nullable();
            $table->timestamps();

            $table->index(['user_id', 'status']);
            $table->index(['user_id', 'updated_at']);
        });

        // CHECK は結果が NULL なら通るため、任意の項目に「NULL か」の条件は要らない。
        DB::statement(<<<'SQL'
            ALTER TABLE applications
                ADD CONSTRAINT applications_status_check
                    CHECK (status IN ('considering', 'screening', 'interviewing', 'offered', 'closed')),
                ADD CONSTRAINT applications_closed_reason_check
                    CHECK (closed_reason IN ('rejected', 'withdrawn', 'declined')),
                ADD CONSTRAINT applications_closed_has_reason_check
                    CHECK ((status = 'closed') = (closed_reason IS NOT NULL)),
                ADD CONSTRAINT applications_work_style_check
                    CHECK (work_style IN ('onsite', 'hybrid', 'remote')),
                ADD CONSTRAINT applications_employment_type_check
                    CHECK (employment_type IN ('full_time', 'contract', 'dispatch', 'other')),
                ADD CONSTRAINT applications_interest_level_check
                    CHECK (interest_level BETWEEN 1 AND 5),
                ADD CONSTRAINT applications_salary_check
                    CHECK (salary_min <= salary_max)
        SQL);
    }

    public function down(): void
    {
        Schema::dropIfExists('applications');
    }
};
