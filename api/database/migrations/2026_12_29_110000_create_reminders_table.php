<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('reminders', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->foreignId('schedule_id')->constrained()->cascadeOnDelete();
            $table->string('kind', 20);
            // 通知した時点の予定日時。
            $table->timestamp('target_at');
            $table->timestamp('read_at')->nullable();
            $table->timestamps();

            // 定期処理が二重に動いても、同じ通知を増やさない。
            $table->unique(['schedule_id', 'kind', 'target_at']);
            $table->index(['user_id', 'read_at']);
        });

        DB::statement(<<<'SQL'
            ALTER TABLE reminders
                ADD CONSTRAINT reminders_kind_check
                    CHECK (kind IN ('three_days', 'today'))
        SQL);
    }

    public function down(): void
    {
        Schema::dropIfExists('reminders');
    }
};
