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
        $this->putJson("/api/posts/{$this->post->id}/repost")->assertOk()->assertJson(['on' => true, 'count' => 1]);
        $this->putJson("/api/posts/{$this->post->id}/save")->assertOk()->assertJson(['on' => true]);
        $this->postJson("/api/posts/{$this->post->id}/share")->assertOk()->assertJson(['shares' => 1]);
        $this->getJson('/api/me/saved')->assertOk()->assertJsonCount(1, 'items');
    }

    /** Лайк ідемпотентний: повтор того самого запиту не перемикає стан і не псує лічильник */
    public function test_like_is_idempotent_and_counter_matches_table(): void
    {
        $url = "/api/posts/{$this->post->id}/like";
        Sanctum::actingAs($this->donor);
        $this->putJson($url)->assertOk()->assertExactJson(['on' => true, 'count' => 1]);
        $this->putJson($url)->assertOk()->assertExactJson(['on' => true, 'count' => 1]); // подвійний тап / повтор
        $this->assertSame(1, $this->post->fresh()->likes_count);

        Sanctum::actingAs($this->soldier->user);
        $this->putJson($url)->assertOk()->assertExactJson(['on' => true, 'count' => 2]);
        $this->getJson('/api/soldiers/grim')->assertOk()->assertJsonPath('posts.0.likes', 2)->assertJsonPath('posts.0.liked', true)->assertJsonPath('posts.0.mine', true);

        Sanctum::actingAs($this->donor);
        $this->deleteJson($url)->assertOk()->assertExactJson(['on' => false, 'count' => 1]);
        $this->deleteJson($url)->assertOk()->assertExactJson(['on' => false, 'count' => 1]);
        $this->assertSame(1, $this->post->fresh()->likes_count);
        $this->getJson('/api/soldiers/grim')->assertOk()->assertJsonPath('posts.0.liked', false);
    }

    public function test_comments_on_post_can_be_deleted_by_author(): void
    {
        Sanctum::actingAs($this->donor);
        $id = $this->postJson("/api/posts/{$this->post->id}/comments", ['body' => 'Тримайтесь'])->assertCreated()->json('id');
        $this->deleteJson("/api/posts/{$this->post->id}/comments/{$id}")->assertOk()->assertJsonPath('count', 0);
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

    public function test_profile_posts_have_mine_flag_for_owner_and_not_for_guest(): void
    {
        // меню «⋯» на профілі показується лише власнику — воно залежить від posts[].mine
        Sanctum::actingAs($this->soldier->user);
        $this->getJson('/api/soldiers/grim')->assertOk()->assertJsonPath('posts.0.mine', true);
        auth()->forgetGuards();
        $this->getJson('/api/soldiers/grim')->assertOk()->assertJsonPath('posts.0.mine', false);
    }

    public function test_edit_post_creates_revision_and_history_works(): void
    {
        // edited_at мусить бути datetime-кастом: інакше toApi/history падають з 500 після першого редагування
        Sanctum::actingAs($this->soldier->user);
        $this->patchJson("/api/posts/{$this->post->id}", ['body' => 'Оновлений текст поста'])
            ->assertOk()->assertJsonPath('body', 'Оновлений текст поста')->assertJsonPath('edited', true);
        $this->getJson("/api/posts/{$this->post->id}/history")
            ->assertOk()
            ->assertJsonPath('current', 'Оновлений текст поста')
            ->assertJsonCount(1, 'revisions')
            ->assertJsonPath('revisions.0.body', $this->post->body);
    }
}
