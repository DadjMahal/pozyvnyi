<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $t) {
            // null = роль ще не обрана (новачок з OAuth); registered_at-подібна мітка
            $t->timestamp('onboarded_at')->nullable()->after('diia_id');
        });
        // ті, хто реєструвався звичайною формою, роль уже вибрав;
        // OAuth-юзери (google_id/diia_id) залишаються з null — їм покажемо вибір ролі
        DB::table('users')->whereNull('google_id')->whereNull('diia_id')->update(['onboarded_at' => now()]);
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $t) {
            $t->dropColumn('onboarded_at');
        });
    }
};
