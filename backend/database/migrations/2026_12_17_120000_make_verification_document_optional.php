<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /** Спрощена верифікація: документи більше не збираємо — тільки селфі у формі */
    public function up(): void
    {
        Schema::table('verifications', function (Blueprint $t) {
            $t->string('document_type', 32)->nullable()->change();
        });
    }

    public function down(): void
    {
        Schema::table('verifications', function (Blueprint $t) {
            $t->string('document_type', 32)->nullable(false)->change();
        });
    }
};
