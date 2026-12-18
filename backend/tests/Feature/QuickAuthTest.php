<?php
namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class QuickAuthTest extends TestCase
{
    use RefreshDatabase;

    public function test_new_email_creates_account_and_requires_onboarding(): void
    {
        $r = $this->postJson('/api/auth/quick', ['login' => 'New@Mail.com', 'password' => 'password123'])
            ->assertCreated()->assertJson(['created' => true, 'user' => ['needsRole' => true, 'email' => 'new@mail.com']]);
        $this->assertNotEmpty($r->json('token'));
    }

    public function test_existing_account_logs_in_and_wrong_password_fails(): void
    {
        User::create(['name' => 'A', 'email' => 'a@t.t', 'password' => 'password123', 'onboarded_at' => now()]);
        $this->postJson('/api/auth/quick', ['login' => 'a@t.t', 'password' => 'password123'])->assertOk()->assertJson(['created' => false]);
        $this->postJson('/api/auth/quick', ['login' => 'a@t.t', 'password' => 'nope'])->assertStatus(422);
    }

    public function test_onboarding_soldier_creates_page_in_one_step(): void
    {
        $u = User::create(['name' => 'Тарас', 'email' => 't@t.t', 'password' => 'password123']);
        Sanctum::actingAs($u);
        $this->postJson('/api/auth/onboard', ['role' => 'soldier', 'callsign' => 'Сокіл'])
            ->assertOk()->assertJsonPath('user.soldier.callsign', 'Сокіл')->assertJsonPath('user.needsRole', false);
    }
}
