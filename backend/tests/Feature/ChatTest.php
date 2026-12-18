<?php
namespace Tests\Feature;

use App\Models\ChatThread;
use App\Models\Soldier;
use App\Models\User;
use App\Services\ChatState;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class ChatTest extends TestCase
{
    use RefreshDatabase;

    private User $donor;
    private User $soldierUser;
    private Soldier $soldier;

    protected function setUp(): void
    {
        parent::setUp();
        $this->donor = User::create(['name' => 'Олена', 'email' => 'd@t.t', 'password' => 'password123', 'role' => 'donor', 'onboarded_at' => now()]);
        $this->soldierUser = User::create(['name' => 'Грім', 'email' => 's@t.t', 'password' => 'password123', 'role' => 'soldier', 'onboarded_at' => now()]);
        $this->soldier = Soldier::create(['user_id' => $this->soldierUser->id, 'slug' => 'grim', 'callsign' => 'Грім', 'status' => 'draft']);
    }

    private function openThread(): int
    {
        Sanctum::actingAs($this->donor);
        return $this->postJson('/api/chats/open/grim')->assertOk()->json('id');
    }

    public function test_both_sides_use_same_thread_endpoints(): void
    {
        $id = $this->openThread();
        $this->postJson("/api/chats/$id/messages", ['body' => 'Привіт!'])->assertCreated()->assertJson(['mine' => true]);

        Sanctum::actingAs($this->soldierUser);
        $this->getJson('/api/chats')->assertOk()->assertJsonPath('0.id', $id)->assertJsonPath('0.unread', 1);
        $this->getJson("/api/chats/$id/messages")->assertOk()->assertJsonPath('messages.0.mine', false);
        $this->postJson("/api/chats/$id/messages", ['body' => 'Дякую 🫡'])->assertCreated();

        // донатер бачить, що його повідомлення прочитане
        Sanctum::actingAs($this->donor);
        $seen = $this->getJson("/api/chats/$id/messages")->json('seen');
        $this->assertGreaterThan(0, $seen);
    }

    public function test_stranger_cannot_read_thread(): void
    {
        $id = $this->openThread();
        $stranger = User::create(['name' => 'X', 'email' => 'x@t.t', 'password' => 'password123', 'onboarded_at' => now()]);
        Sanctum::actingAs($stranger);
        $this->getJson("/api/chats/$id/messages")->assertNotFound();
        $this->postJson("/api/chats/$id/draft", ['text' => 'hi'])->assertNotFound();
    }

    public function test_draft_is_visible_to_peer_and_cleared_on_send(): void
    {
        $id = $this->openThread();
        $this->postJson("/api/chats/$id/draft", ['text' => 'Пиш'])->assertNoContent();
        $this->assertSame('Пиш', ChatState::draft($id, $this->donor->id)['t']);

        $this->postJson("/api/chats/$id/messages", ['body' => 'Пишу вам'])->assertCreated();
        $this->assertNull(ChatState::draft($id, $this->donor->id));
    }

    public function test_cannot_chat_with_yourself(): void
    {
        Sanctum::actingAs($this->soldierUser);
        $this->postJson('/api/chats/open/grim')->assertStatus(422);
        $this->assertSame(0, ChatThread::count());
    }
}
