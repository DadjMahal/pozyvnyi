<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** Взаємодія з постами: коментарі, репости, збереження, лічильник шерингу */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('post_comments', function (Blueprint $t) {
            $t->id();
            $t->foreignId('post_id')->constrained()->cascadeOnDelete();
            $t->foreignId('user_id')->constrained()->cascadeOnDelete();
            $t->string('body', 500);
            $t->timestamps();
            $t->index(['post_id', 'id']);
        });
        Schema::create('post_reposts', function (Blueprint $t) {
            $t->id();
            $t->foreignId('post_id')->constrained()->cascadeOnDelete();
            $t->foreignId('user_id')->constrained()->cascadeOnDelete();
            $t->timestamps();
            $t->unique(['post_id', 'user_id']);
        });
        Schema::create('post_saves', function (Blueprint $t) {
            $t->id();
            $t->foreignId('post_id')->constrained()->cascadeOnDelete();
            $t->foreignId('user_id')->constrained()->cascadeOnDelete();
            $t->timestamps();
            $t->unique(['post_id', 'user_id']);
        });
        Schema::table('posts', fn (Blueprint $t) => $t->unsignedInteger('shares_count')->default(0));
    }

    public function down(): void
    {
        Schema::dropIfExists('post_saves');
        Schema::dropIfExists('post_reposts');
        Schema::dropIfExists('post_comments');
        Schema::table('posts', fn (Blueprint $t) => $t->dropColumn('shares_count'));
    }
};
