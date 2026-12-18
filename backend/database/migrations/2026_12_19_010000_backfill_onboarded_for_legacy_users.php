<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    /**
     * Старі акаунти (до v3 з quick-входом) уже мали роль, але onboarded_at у них null —
     * інакше після апгрейду вони вперше бачили б питання «Хто ви?».
     * Нові (created_at після апгрейду) лишаються null — їм онбординг показується.
     */
    public function up(): void
    {
        DB::table('users')
            ->whereNull('onboarded_at')
            ->where('created_at', '<', '2026-12-18 12:00:00')
            ->update(['onboarded_at' => DB::raw('created_at')]);
    }

    public function down(): void
    {
        // назад не відкочуємо: позначка лише прибирає зайве питання
    }
};
