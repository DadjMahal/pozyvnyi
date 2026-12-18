<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /** Стеження (і військові, і донатери стежать за військовими) + публічний профіль донатера */
    public function up(): void
    {
        Schema::table('users', function (Blueprint $t) {
            $t->string('slug', 40)->nullable()->unique();
            $t->string('bio', 280)->nullable();
            $t->string('avatar_path')->nullable();
            $t->boolean('is_public')->default(false);
        });
        Schema::create('follows', function (Blueprint $t) {
            $t->id();
            $t->foreignId('user_id')->constrained()->cascadeOnDelete();     // хто стежить
            $t->foreignId('soldier_id')->constrained()->cascadeOnDelete();  // за ким (лише військові — донатера стежити не можна)
            $t->timestamps();
            $t->unique(['user_id', 'soldier_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('follows');
        Schema::table('users', function (Blueprint $t) {
            $t->dropColumn(['slug', 'bio', 'avatar_path', 'is_public']);
        });
    }
};
