<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** PostgreSQL не індексує зовнішні ключі сам: чат і стрічки донатів сканували таблиці повністю */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('chat_messages', function (Blueprint $t) {
            $t->index(['thread_id', 'id']);
            $t->index(['thread_id', 'read_at']);
        });
        Schema::table('chat_threads', fn (Blueprint $t) => $t->index(['user_id', 'last_message_at']));
        Schema::table('donations', function (Blueprint $t) {
            $t->index(['soldier_id', 'occurred_at']);
            $t->index('intent_id');
        });
        Schema::table('donation_intents', fn (Blueprint $t) => $t->index('donor_user_id'));
    }

    public function down(): void
    {
        Schema::table('chat_messages', function (Blueprint $t) {
            $t->dropIndex(['thread_id', 'id']);
            $t->dropIndex(['thread_id', 'read_at']);
        });
        Schema::table('chat_threads', fn (Blueprint $t) => $t->dropIndex(['user_id', 'last_message_at']));
        Schema::table('donations', function (Blueprint $t) {
            $t->dropIndex(['soldier_id', 'occurred_at']);
            $t->dropIndex(['intent_id']);
        });
        Schema::table('donation_intents', fn (Blueprint $t) => $t->dropIndex(['donor_user_id']));
    }
};
