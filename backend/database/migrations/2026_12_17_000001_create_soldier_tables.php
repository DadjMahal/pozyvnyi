<?php
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{

    public function up(): void
    {
        Schema::create('soldiers', function (Blueprint $t) {
            $t->id();
            $t->foreignId('user_id')->unique()->constrained()->cascadeOnDelete();
            $t->string('slug', 40)->unique();
            $t->string('callsign', 40);
            $t->text('full_name')->nullable(); // encrypted cast, бачить лише модератор
            $t->string('role_title', 80)->nullable();
            $t->string('unit_public', 80)->nullable();
            $t->string('front', 80)->nullable();
            $t->text('bio')->nullable();
            $t->string('status', 16)->default('draft')->index(); // draft | pending | verified | rejected | blocked
            $t->string('ref_code', 12)->nullable()->unique();
            $t->timestamp('verified_at')->nullable();
            $t->unsignedTinyInteger('trust_score')->default(0)->index();
            $t->json('trust_parts')->nullable();
            $t->json('design')->nullable();
            $t->json('followers')->nullable();
            $t->timestamps();
        });
        Schema::create('verifications', function (Blueprint $t) {
            $t->id();
            $t->foreignId('soldier_id')->constrained()->cascadeOnDelete();
            $t->string('document_type', 32);
            $t->string('document_path')->nullable();
            $t->string('selfie_path')->nullable();
            $t->boolean('diia_confirmed')->default(false);
            $t->foreignId('referrer_soldier_id')->nullable()->constrained('soldiers')->nullOnDelete();
            $t->string('status', 16)->default('pending')->index(); // pending | approved | rejected
            $t->foreignId('reviewer_id')->nullable()->constrained('users')->nullOnDelete();
            $t->text('review_note')->nullable();
            $t->timestamp('reviewed_at')->nullable();
            $t->timestamp('files_purged_at')->nullable();
            $t->timestamps();
        });
        Schema::create('mono_connections', function (Blueprint $t) {
            $t->id();
            $t->foreignId('soldier_id')->unique()->constrained()->cascadeOnDelete();
            $t->string('driver', 16); // personal | public | corporate
            $t->text('token')->nullable(); // encrypted cast
            $t->string('client_id')->nullable();
            $t->uuid('webhook_secret')->unique();
            $t->string('webhook_status', 16)->default('none'); // none | subscribed | active | error
            $t->json('meta')->nullable();
            $t->timestamp('last_event_at')->nullable();
            $t->string('last_error')->nullable();
            $t->timestamps();
        });
        Schema::create('jars', function (Blueprint $t) {
            $t->id();
            $t->foreignId('soldier_id')->constrained()->cascadeOnDelete();
            $t->foreignId('mono_connection_id')->nullable()->constrained()->nullOnDelete();
            $t->string('mono_jar_id')->nullable()->index(); // довгий id банки з client-info (= account у вебхуку)
            $t->string('send_id', 32); // короткий id з посилання send.monobank.ua/jar/{send_id}
            $t->string('title');
            $t->unsignedBigInteger('goal_amount')->nullable();
            $t->unsignedBigInteger('balance')->default(0);
            $t->boolean('is_primary')->default(false);
            $t->timestamp('last_synced_at')->nullable();
            $t->timestamp('last_polled_at')->nullable();
            $t->timestamps();
        });
        Schema::create('fun_items', function (Blueprint $t) {
            $t->id();
            $t->foreignId('soldier_id')->constrained()->cascadeOnDelete();
            $t->foreignId('jar_id')->nullable()->constrained()->nullOnDelete();
            $t->string('emoji', 16);
            $t->string('title', 40);
            $t->unsignedInteger('price'); // копійки
            $t->smallInteger('sort')->default(0);
            $t->timestamps();
        });
        Schema::create('goals', function (Blueprint $t) {
            $t->id();
            $t->foreignId('soldier_id')->constrained()->cascadeOnDelete();
            $t->foreignId('jar_id')->nullable()->constrained()->nullOnDelete();
            $t->string('title', 80);
            $t->string('description', 255)->nullable();
            $t->unsignedBigInteger('target');
            $t->unsignedBigInteger('raised')->default(0);
            $t->boolean('is_urgent')->default(false);
            $t->string('status', 8)->default('open')->index(); // open | closed
            $t->timestamp('closed_at')->nullable();
            $t->timestamps();
        });
        Schema::create('links', function (Blueprint $t) {
            $t->id();
            $t->foreignId('soldier_id')->constrained()->cascadeOnDelete();
            $t->string('emoji', 16)->nullable();
            $t->string('title', 60);
            $t->string('url', 512);
            $t->smallInteger('sort')->default(0);
            $t->timestamps();
        });
        Schema::create('posts', function (Blueprint $t) {
            $t->id();
            $t->foreignId('soldier_id')->constrained()->cascadeOnDelete();
            $t->text('body');
            $t->string('media_type', 8)->nullable(); // photo | video
            $t->string('media_path')->nullable();
            $t->unsignedInteger('likes_count')->default(0);
            $t->timestamps();
        });
        Schema::create('post_likes', function (Blueprint $t) {
            $t->id();
            $t->foreignId('post_id')->constrained()->cascadeOnDelete();
            $t->foreignId('user_id')->constrained()->cascadeOnDelete();
            $t->unique(['post_id', 'user_id']);
            $t->timestamps();
        });
    }

    public function down(): void
    {
        foreach (['post_likes', 'posts', 'links', 'goals', 'fun_items', 'jars', 'mono_connections', 'verifications', 'soldiers'] as $t) {
            Schema::dropIfExists($t);
        }
    }
};
