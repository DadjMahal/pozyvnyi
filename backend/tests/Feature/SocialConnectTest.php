<?php
namespace Tests\Feature;

use App\Models\Soldier;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class SocialConnectTest extends TestCase
{
    use RefreshDatabase;

    private function soldier(): void
    {
        $u = User::create(['name' => 'Грім', 'email' => 's@t.t', 'password' => 'password123', 'role' => 'soldier', 'onboarded_at' => now()]);
        Soldier::create(['user_id' => $u->id, 'slug' => 'grim', 'callsign' => 'Грім', 'status' => 'verified']);
        Sanctum::actingAs($u);
    }

    public function test_connect_builds_authorize_urls_for_all_networks(): void
    {
        $this->soldier();
        config([
            'services.facebook' => ['app_id' => 'fbid', 'app_secret' => 'fbsec'],
            'services.instagram' => ['client_id' => 'igid', 'client_secret' => 'igsec'],
            'services.tiktok' => ['client_key' => 'ttkey', 'client_secret' => 'ttsec'],
            'services.x' => ['client_id' => 'xid', 'client_secret' => 'xsec'],
        ]);
        // Instagram тепер через Facebook Login (той самий dialog.facebook.com)
        $hosts = ['fb' => 'facebook.com', 'ig' => 'facebook.com', 'tt' => 'tiktok.com', 'x' => 'twitter.com'];
        foreach ($hosts as $net => $host) {
            $url = $this->getJson("/api/me/social/{$net}/connect")->assertOk()->json('url');
            $this->assertIsString($url);
            $this->assertStringContainsString($host, $url, "authorize url для {$net}");
            $this->assertStringContainsString('/api/social/'.$net.'/callback', rawurldecode($url));
        }
        $igUrl = (string) $this->getJson('/api/me/social/ig/connect')->json('url');
        $this->assertStringContainsString('instagram_basic', rawurldecode($igUrl));
        $fbUrl = (string) $this->getJson('/api/me/social/fb/connect')->json('url');
        $this->assertStringContainsString('pages_show_list', rawurldecode($fbUrl));
    }

    public function test_connect_returns_hint_when_keys_missing(): void
    {
        $this->soldier();
        config([
            'services.facebook' => ['app_id' => null, 'app_secret' => null],
            'services.instagram' => ['client_id' => null, 'client_secret' => null],
            'services.tiktok' => ['client_key' => null, 'client_secret' => null],
            'services.x' => ['client_id' => null, 'client_secret' => null],
        ]);
        foreach (['fb' => 'Facebook', 'ig' => 'Instagram', 'tt' => 'TikTok', 'x' => 'X'] as $net => $hint) {
            $r = $this->getJson("/api/me/social/{$net}/connect")->assertStatus(422);
            $this->assertStringContainsString($hint, (string) $r->json('message'));
        }
    }
}
