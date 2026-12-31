<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            // カレンダー用URLの文字列は保存せず、SHA-256(16進数で64文字)だけを残す。
            $table->char('calendar_token_hash', 64)->nullable()->unique()->after('demo_expires_at');
            $table->timestamp('calendar_token_created_at')->nullable()->after('calendar_token_hash');
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn(['calendar_token_hash', 'calendar_token_created_at']);
        });
    }
};
