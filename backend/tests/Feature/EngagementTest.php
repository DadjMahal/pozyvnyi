<?php
namespace Tests\Feature;

use App\Models\Post;
use App\Models\Soldier;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class EngagementTest extends TestCase
{
    use RefreshDatabase;

    private User $donor;
    private Soldier $soldier;
    private Post $post;

    protected function setUp(): void
    {
        parent::setUp();
        $this->donor = User::create(['name' => 'Олена', 'email' => 'd@t.t', 'password' => 'password123', 'role' => 'donor', 'onboarded_at' => now()]);
        $su = User::create(['name' => 'Грім', 'email' => 's@t.t', 'password' => 'password123', 'role' => 'soldier', 'onboarded_at' => now()]);
        $this->soldier = Soldier::create(['user_id' => $su->id, 'slug' => 'grim', 'callsign' => 'Грім', 'status' => 'verified']);
        $this->post = Post::create(['soldier_id' => $this->soldier->id, 'body' => 'Привіт зі зміни']);
    }

    public function test_comment_repost_save_share_flow(): void
    {
        Sanctum::actingAs($this->donor);
        $this->postJson("/api/posts/{$this->post->id}/comments", ['body' => 'Дякую!'])->assertCreated()->assertJsonPath('mine', true);
        $this->getJson("/api/posts/{$this->post->id}/comments")->assertOk()->assertJsonPath('count', 1);
        $this->postJson("/api/posts/{$this->post->id}/repost")->assertOk()->assertJson(['reposted' => true, 'count' => 1]);
        $this->postJson("/api/posts/{$this->post->id}/save")->assertOk()->assertJson(['saved' => true]);
        $this->postJson("/api/posts/{$this->post->id}/share")->assertOk()->assertJson(['shares' => 1]);
        $this->getJson('/api/me/saved')->assertOk()->assertJsonCount(1, 'items');
    }

    public function test_opsec_blocks_coordinates_in_comments(): void
    {
        Sanctum::actingAs($this->donor);
        $this->postJson("/api/posts/{$this->post->id}/comments", ['body' => 'Координати 50.4501, 30.5234'])->assertStatus(422);
    }

    public function test_followers_and_following_lists(): void
    {
        Sanctum::actingAs($this->donor);
        $this->postJson('/api/soldiers/grim/follow')->assertOk();
        $this->getJson('/api/soldiers/grim/followers')->assertOk()->assertJsonPath('count', 1);
        $this->getJson('/api/soldiers/grim')->assertOk()->assertJsonPath('platformFollowers', 1);
    }
}
