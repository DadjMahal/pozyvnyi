<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('social_item_comments', function (Blueprint $t) {
            $t->id();
            $t->foreignId('social_item_id')->constrained()->cascadeOnDelete();
            $t->foreignId('user_id')->constrained()->cascadeOnDelete();
            $t->text('body');
            $t->timestamps();
            $t->index(['social_item_id', 'id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('social_item_comments');
    }
};
