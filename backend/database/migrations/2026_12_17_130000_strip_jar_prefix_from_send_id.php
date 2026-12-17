<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    /** monobank почав віддавати sendId з префіксом 'jar/' — знімаємо дублікати в посиланнях */
    public function up(): void
    {
        DB::statement("UPDATE jars SET send_id = regexp_replace(send_id, '^jar/', '') WHERE send_id ILIKE 'jar/%'");
    }

    public function down(): void
    {
        // префікс не відновлюємо — він і не потрібен
    }
};
