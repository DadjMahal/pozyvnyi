<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $t) {
            $t->string('google_id')->nullable()->unique()->after('phone');
            $t->string('diia_id', 64)->nullable()->unique()->after('google_id'); // РНОКПП-хеш від Дія.ID або sandbox-ID
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $t) {
            $t->dropColumn(['google_id', 'diia_id']);
        });
    }
};
