<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('schedules', function (Blueprint $table) {
            $table->id();
            $table->foreignId('application_id')->constrained()->cascadeOnDelete();
            $table->string('type', 20);
            $table->string('title', 100);
            $table->timestamp('scheduled_at');
            $table->timestamp('done_at')->nullable();
            $table->text('review_memo')->nullable();
            $table->timestamps();

            $table->index(['application_id', 'scheduled_at']);
            // 通知を作る処理が、全員分の予定を日付で探すため。
            $table->index('scheduled_at');
        });

        DB::statement(<<<'SQL'
            ALTER TABLE schedules
                ADD CONSTRAINT schedules_type_check
                    CHECK (type IN ('casual', 'interview', 'test', 'deadline', 'other'))
        SQL);
    }

    public function down(): void
    {
        Schema::dropIfExists('schedules');
    }
};
