<?php
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{

    public function up(): void
    {
        // Намір донату: створюється, коли користувач тапнув "задонатити" на нашому сайті
        Schema::create('donation_intents', function (Blueprint $t) {
            $t->id();
            $t->string('code', 8)->unique(); // PZ-XXXXX без префікса
            $t->foreignId('soldier_id')->constrained()->cascadeOnDelete();
            $t->foreignId('jar_id')->constrained()->cascadeOnDelete();
            $t->string('target_type', 8); // fun | goal | free
            $t->unsignedBigInteger('target_id')->nullable();
            $t->string('content_type', 12)->nullable(); // post | social — донат "за контент"
            $t->unsignedBigInteger('content_id')->nullable();
            $t->unsignedSmallInteger('quantity')->default(1);
            $t->string('label', 120);
            $t->unsignedBigInteger('expected_amount'); // скільки хотів задонатити (копійки)
            $t->unsignedBigInteger('suggested_amount')->index(); // з кодовими копійками
            $t->string('comment', 160);
            $t->string('jar_url', 512);
            $t->foreignId('donor_user_id')->nullable()->constrained('users')->nullOnDelete();
            $t->string('donor_name', 60)->nullable();
            $t->boolean('is_anonymous')->default(false);
            $t->string('message', 280)->nullable();
            $t->string('status', 10)->default('created')->index(); // created | opened | matched | expired
            $t->unsignedBigInteger('donation_id')->nullable()->index();
            $t->json('source')->nullable();
            $t->string('ip_hash', 64)->nullable();
            $t->timestamp('opened_at')->nullable();
            $t->timestamp('matched_at')->nullable();
            $t->timestamp('expires_at');
            $t->timestamps();
            $t->index(['jar_id', 'status', 'created_at']);
        });
        // Факт надходження в банку (з вебхука / виписки monobank)
        Schema::create('donations', function (Blueprint $t) {
            $t->id();
            $t->foreignId('soldier_id')->constrained()->cascadeOnDelete();
            $t->foreignId('jar_id')->nullable()->constrained()->nullOnDelete();
            $t->foreignId('intent_id')->nullable()->constrained('donation_intents')->nullOnDelete();
            $t->foreignId('goal_id')->nullable()->constrained()->nullOnDelete();
            $t->string('mono_statement_id')->unique();
            $t->unsignedBigInteger('amount');
            $t->string('comment')->nullable();
            $t->string('counter_label', 60)->nullable(); // "Олена К." — маскується
            $t->timestamp('occurred_at')->index();
            $t->string('source', 16); // webhook | poll | public_balance | manual
            $t->string('match_method', 16)->default('none')->index(); // code | amount_tag | amount_window | manual | ambiguous | none
            $t->unsignedTinyInteger('match_confidence')->default(0);
            $t->boolean('is_public')->default(false);
            $t->json('meta')->nullable();
            $t->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('donations');
        Schema::dropIfExists('donation_intents');
    }
};
