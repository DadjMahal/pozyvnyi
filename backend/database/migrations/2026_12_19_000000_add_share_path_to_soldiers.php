<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /** Мініатюра для соцмереж (OG 1200×630): колонку забули в попередній міграції — завантаження падало з SQL-помилкою */
    public function up(): void
    {
        if (! Schema::hasColumn('soldiers', 'share_path')) {
            Schema::table('soldiers', fn (Blueprint $t) => $t->string('share_path')->nullable());
        }
    }

    public function down(): void
    {
        if (Schema::hasColumn('soldiers', 'share_path')) {
            Schema::table('soldiers', fn (Blueprint $t) => $t->dropColumn('share_path'));
        }
    }
};
