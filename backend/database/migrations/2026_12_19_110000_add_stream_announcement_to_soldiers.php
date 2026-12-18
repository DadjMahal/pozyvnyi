<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** Анонс стріму на сторінці військового: оголошення з датою і посиланням на платформу (не пряма трансляція) */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('soldiers', function (Blueprint $t) {
            $t->string('stream_title', 120)->nullable();
            $t->timestamp('stream_at')->nullable()->index();
            $t->string('stream_platform', 16)->nullable();
            $t->string('stream_url', 512)->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('soldiers', function (Blueprint $t) {
            $t->dropColumn(['stream_title', 'stream_at', 'stream_platform', 'stream_url']);
        });
    }
};
