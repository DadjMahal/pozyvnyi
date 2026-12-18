<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('soldiers', function (Blueprint $t) {
            $t->string('avatar_path')->nullable();
            $t->string('backdrop_path')->nullable();
            $t->string('cover_path')->nullable();
            $t->string('share_path')->nullable();// мініатюра для соцмереж (OG 1200×630): без колонки падало завантаження
        });
    }

    public function down(): void
    {
        Schema::table('soldiers', function (Blueprint $t) {
            $t->dropColumn(['avatar_path', 'backdrop_path', 'cover_path', 'share_path']);
        });
    }
};
