<?php
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{

    public function up(): void
    {
        Schema::create('reports', function (Blueprint $t) {
            $t->id();
            $t->foreignId('soldier_id')->constrained()->cascadeOnDelete();
            $t->foreignId('goal_id')->nullable()->constrained()->nullOnDelete();
            $t->string('title', 120);
            $t->text('body');
            $t->unsignedBigInteger('raised')->default(0);
            $t->unsignedBigInteger('spent')->default(0);
            $t->string('status', 10)->default('published')->index(); // published | flagged | hidden
            $t->unsignedInteger('confirmations_count')->default(0);
            $t->timestamp('published_at')->nullable();
            $t->timestamps();
        });
        Schema::create('report_files', function (Blueprint $t) {
            $t->id();
            $t->foreignId('report_id')->constrained()->cascadeOnDelete();
            $t->string('path');
            $t->string('mime', 64)->nullable();
            $t->string('kind', 8); // receipt | photo
            $t->timestamps();
        });
        Schema::create('report_confirmations', function (Blueprint $t) {
            $t->id();
            $t->foreignId('report_id')->constrained()->cascadeOnDelete();
            $t->foreignId('user_id')->constrained()->cascadeOnDelete();
            $t->unique(['report_id', 'user_id']);
            $t->timestamps();
        });
        Schema::create('social_accounts', function (Blueprint $t) {
            $t->id();
            $t->foreignId('soldier_id')->constrained()->cascadeOnDelete();
            $t->string('network', 4); // ig | tt | x
            $t->string('external_id')->nullable();
            $t->string('handle')->nullable();
            $t->text('access_token')->nullable();
            $t->text('refresh_token')->nullable();
            $t->timestamp('token_expires_at')->nullable();
            $t->unsignedBigInteger('followers')->default(0);
            $t->boolean('auto_import')->default(true);
            $t->timestamp('last_synced_at')->nullable();
            $t->timestamps();
            $t->unique(['soldier_id', 'network']);
        });
        Schema::create('social_items', function (Blueprint $t) {
            $t->id();
            $t->foreignId('soldier_id')->constrained()->cascadeOnDelete();
            $t->foreignId('social_account_id')->constrained()->cascadeOnDelete();
            $t->string('network', 4);
            $t->string('external_id');
            $t->string('type', 8); // reel | photo | tweet
            $t->text('caption')->nullable();
            $t->string('cover_url', 1024)->nullable();
            $t->string('permalink', 1024)->nullable();
            $t->string('embed_url', 1024)->nullable();
            $t->unsignedBigInteger('metric')->default(0); // перегляди або лайки
            $t->unsignedInteger('duration')->nullable();
            $t->timestamp('published_at')->nullable();
            $t->boolean('is_pinned')->default(false);
            $t->boolean('is_hidden')->default(false);
            $t->timestamps();
            $t->unique(['social_account_id', 'external_id']);
        });
    }

    public function down(): void
    {
        foreach (['social_items', 'social_accounts', 'report_confirmations', 'report_files', 'reports'] as $t) {
            Schema::dropIfExists($t);
        }
    }
};
