<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('status_histories', function (Blueprint $table) {
            $table->id();
            $table->foreignId('application_id')->constrained()->cascadeOnDelete();
            // 登録の履歴だけ null になる。
            $table->string('from_status', 20)->nullable();
            $table->string('to_status', 20);
            $table->string('closed_reason', 20)->nullable();
            $table->timestamp('changed_at');
            $table->timestamp('reverted_at')->nullable();
            $table->timestamps();

            $table->index(['application_id', 'id']);
        });

        DB::statement(<<<'SQL'
            ALTER TABLE status_histories
                ADD CONSTRAINT status_histories_from_status_check
                    CHECK (from_status IN ('considering', 'screening', 'interviewing', 'offered', 'closed')),
                ADD CONSTRAINT status_histories_to_status_check
                    CHECK (to_status IN ('considering', 'screening', 'interviewing', 'offered', 'closed')),
                ADD CONSTRAINT status_histories_closed_reason_check
                    CHECK (closed_reason IN ('rejected', 'withdrawn', 'declined')),
                ADD CONSTRAINT status_histories_closed_has_reason_check
                    CHECK ((to_status = 'closed') = (closed_reason IS NOT NULL))
        SQL);
    }

    public function down(): void
    {
        Schema::dropIfExists('status_histories');
    }
};
