<?php
namespace Tests\Feature;

use App\Models\Jar;
use App\Models\Soldier;
use App\Models\User;
use App\Services\Donations\DonationIntentService;
use App\Services\Donations\DonationMatcher;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Request;
use Tests\TestCase;

class DonationMatcherTest extends TestCase
{
    use RefreshDatabase;

    private Soldier $soldier;
    private Jar $jar;

    protected function setUp(): void
    {
        parent::setUp();
        $user = User::create(['name' => 'Грім', 'email' => 'g@t.t', 'password' => 'password123', 'role' => 'soldier']);
        $this->soldier = Soldier::create(['user_id' => $user->id, 'slug' => 'grim', 'callsign' => 'Грім', 'status' => 'verified']);
        $this->jar = Jar::create(['soldier_id' => $this->soldier->id, 'mono_jar_id' => 'JAR1', 'send_id' => 'abc', 'title' => 'Банка', 'is_primary' => true]);
        $this->soldier->funItems()->create(['emoji' => '🌯', 'title' => 'Шавуха', 'price' => 15000]);
    }

    private function intent(array $extra = [])
    {
        return app(DonationIntentService::class)->create($this->soldier, ['target_type' => 'fun', 'target_id' => $this->soldier->funItems()->first()->id, 'quantity' => 1] + $extra, null, Request::create('/'));
    }

    public function test_matches_by_code_in_comment(): void
    {
        $intent = $this->intent();
        $d = app(DonationMatcher::class)->ingest($this->jar, ['id' => 'tx1', 'time' => time(), 'amount' => 15000, 'comment' => 'дякую! '.$intent->displayCode()], 'webhook');
        $this->assertSame('code', $d->fresh()->match_method);
        $this->assertSame('matched', $intent->fresh()->status);
    }

    public function test_matches_by_kopeck_tag_without_comment(): void
    {
        $intent = $this->intent();
        $this->assertNotSame($intent->expected_amount, $intent->suggested_amount);
        $d = app(DonationMatcher::class)->ingest($this->jar, ['id' => 'tx2', 'time' => time(), 'amount' => $intent->suggested_amount], 'webhook');
        $this->assertSame('amount_tag', $d->fresh()->match_method);
    }

    public function test_ambiguous_when_two_same_amount_intents(): void
    {
        $this->intent(); $this->intent();
        $d = app(DonationMatcher::class)->ingest($this->jar, ['id' => 'tx3', 'time' => time(), 'amount' => 15000], 'webhook');
        $this->assertSame('ambiguous', $d->fresh()->match_method);
    }

    public function test_ignores_outgoing_and_duplicates(): void
    {
        $m = app(DonationMatcher::class);
        $this->assertNull($m->ingest($this->jar, ['id' => 'out', 'time' => time(), 'amount' => -5000], 'webhook'));
        $a = $m->ingest($this->jar, ['id' => 'dup', 'time' => time(), 'amount' => 5000], 'webhook');
        $b = $m->ingest($this->jar, ['id' => 'dup', 'time' => time(), 'amount' => 5000], 'webhook');
        $this->assertSame($a->id, $b->id);
    }
}
