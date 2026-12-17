<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    /** monobank почав віддавати sendId з префіксом 'jar/' — знімаємо дублікати в посиланнях */
    public function up(): void
    {
        // substr/LIKE працюють і в PostgreSQL, і в SQLite (для CI-тестів)
        DB::statement("UPDATE jars SET send_id = substr(send_id, 5) WHERE send_id LIKE 'jar/%'");
    }

    public function down(): void
    {
        // префікс не відновлюємо — він і не потрібен
    }
};
