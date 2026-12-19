<?php
namespace Tests\Feature;

use App\Models\Post;
use App\Models\Soldier;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class FollowTest extends TestCase
{
    use RefreshDatabase;

    private User $donor;
    private Soldier $soldier;

    protected function setUp(): void
    {
        parent::setUp();
        $this->donor = User::create(['name' => 'Олена', 'email' => 'd@t.t', 'password' => 'password123', 'role' => 'donor', 'onboarded_at' => now()]);
        $su = User::create(['name' => 'Грім', 'email' => 's@t.t', 'password' => 'password123', 'role' => 'soldier', 'onboarded_at' => now()]);
        $this->soldier = Soldier::create(['user_id' => $su->id, 'slug' => 'grim', 'callsign' => 'Грім', 'status' => 'verified']);
    }

    public function test_donor_follows_soldier_and_sees_feed(): void
    {
        Sanctum::actingAs($this->donor);
        $this->postJson('/api/soldiers/grim/follow')->assertOk()->assertJson(['following' => true, 'followers' => 1]);
        Post::create(['soldier_id' => $this->soldier->id, 'body' => 'Привіт зі зміни']);
        $this->getJson('/api/me/feed')->assertOk()->assertJsonPath('items.0.kind', 'post');
        $this->getJson('/api/me/following')->assertOk()->assertJsonCount(1);
        $this->deleteJson('/api/soldiers/grim/follow')->assertOk()->assertJson(['following' => false]);
        // головна «Стрічка» гібридна (бачить усіх), тому склад підписок перевіряємо через /me/following
        $this->getJson('/api/me/following')->assertOk()->assertJsonCount(0);
    }

    public function test_cannot_follow_yourself(): void
    {
        Sanctum::actingAs($this->soldier->user);
        $this->postJson('/api/soldiers/grim/follow')->assertStatus(422);
    }

    public function test_donor_cannot_be_followed_because_no_soldier_row(): void
    {
        Sanctum::actingAs($this->soldier->user);
        $this->postJson('/api/soldiers/'.'olena/follow')->assertNotFound();
    }

    public function test_private_donor_page_hidden_public_visible(): void
    {
        $this->getJson('/api/users/olena')->assertNotFound();
        $this->donor->update(['is_public' => true, 'slug' => 'olena']);
        $this->getJson('/api/users/olena')->assertOk()->assertJsonPath('name', 'Олена')->assertJsonMissing(['email']);
    }

    public function test_donor_profile_update_and_reserved_slug(): void
    {
        Sanctum::actingAs($this->donor);
        $this->patchJson('/api/me/profile', ['is_public' => true])->assertOk()->assertJsonPath('isPublic', true);
        $this->assertNotNull($this->donor->fresh()->slug);
        $this->patchJson('/api/me/profile', ['slug' => 'feed'])->assertStatus(422);
        $this->patchJson('/api/me/profile', ['slug' => 'grim'])->assertStatus(422);
    }
}
