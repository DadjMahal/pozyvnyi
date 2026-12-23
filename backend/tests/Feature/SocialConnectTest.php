<?php
namespace Tests\Feature;

use App\Models\Soldier;
use App\Models\User;
use App\Services\Social\FacebookProvider;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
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
            'services.instagram' => ['client_id' => 'igid', 'client_secret' => 'igsec', 'config_id' => 'igcfg'],
            'services.tiktok' => ['client_key' => 'ttkey', 'client_secret' => 'ttsec'],
            'services.x' => ['client_id' => 'xid', 'client_secret' => 'xsec'],
        ]);
        // Instagram — Unified Login (Facebook Login for Business з config_id)
        $hosts = ["fb" => "facebook.com", "ig" => "facebook.com", "tt" => "tiktok.com", "x" => "twitter.com"];
        foreach ($hosts as $net => $host) {
            $url = $this->getJson("/api/me/social/{$net}/connect")->assertOk()->json('url');
            $this->assertIsString($url);
            $this->assertStringContainsString($host, $url, "authorize url для {$net}");
            $this->assertStringContainsString('/api/social/'.$net.'/callback', rawurldecode($url));
        }
        $igUrl = (string) $this->getJson('/api/me/social/ig/connect')->json('url');
        $this->assertStringContainsString('config_id=igcfg', rawurldecode($igUrl));
        $fbUrl = rawurldecode((string) $this->getJson('/api/me/social/fb/connect')->json('url'));
        $this->assertStringContainsString('user_posts', $fbUrl);
        $this->assertStringNotContainsString('pages_show_list', $fbUrl);
    }

    public function test_fb_exchange_returns_personal_profile_and_posts(): void
    {
        Http::fake([
            'graph.facebook.com/v21.0/oauth/access_token*' => Http::response(['access_token' => 'tok']),
            'graph.facebook.com/v21.0/me?*' => Http::response(['id' => '123', 'name' => 'Тарас']),
            'graph.facebook.com/v21.0/me/posts*' => Http::response(['data' => [[
                'id' => '1_2', 'message' => 'Привіт', 'permalink_url' => 'https://fb.com/p', 'created_time' => '2026-12-19T10:00:00+0000',
            ]]]),
        ]);
        config(['services.facebook' => ['app_id' => 'fa', 'app_secret' => 'fs']]);
        $p = new FacebookProvider();
        $t = $p->exchange('code', 'https://x/cb');
        $this->assertSame('123', $t['external_id']);
        $this->assertSame('Тарас', $t['handle']);
        $this->assertSame(0, $t['followers']);

        $acc = new \App\Models\SocialAccount(['external_id' => '123', 'access_token' => 'tok']);
        $this->assertSame('Тарас', $p->profile($acc)['handle']);
        $this->assertSame(0, $p->profile($acc)['followers']);
        $items = $p->fetchRecent($acc);
        $this->assertCount(1, $items);
        $this->assertSame('Привіт', $items[0]['caption']);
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
