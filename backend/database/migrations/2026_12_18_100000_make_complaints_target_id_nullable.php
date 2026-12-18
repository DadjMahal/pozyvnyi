<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // фідбек («Знайшли помилку?») пишеться в complaints без таргета
        Schema::table('complaints', function (Blueprint $t) {
            $t->unsignedBigInteger('target_id')->nullable()->change();
        });
    }

    public function down(): void
    {
        Schema::table('complaints', function (Blueprint $t) {
            $t->unsignedBigInteger('target_id')->change();
        });
    }
};
