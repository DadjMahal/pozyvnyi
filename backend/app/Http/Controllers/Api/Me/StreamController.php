<?php
namespace App\Http\Controllers\Api\Me;

use App\Http\Controllers\Controller;
use Carbon\Carbon;
use Illuminate\Http\Request;

/** Анонс стріму: назва, час, платформа і посилання. Без керування трансляцією — лише оголошення. */
class StreamController extends Controller
{
    public function update(Request $r)
    {
        $d = $r->validate([
            'title' => 'required|string|min:3|max:120',
            'at' => 'required|date|after:-1 day',
            'platform' => 'required|in:tiktok,twitch,youtube,instagram,other',
            'url' => 'nullable|url:https|max:512',
        ]);
        $s = $this->currentSoldier();
        $s->update([
            'stream_title' => $d['title'],
            'stream_at' => Carbon::parse($d['at']),
            'stream_platform' => $d['platform'],
            'stream_url' => $d['url'] ?? null,
        ]);
        return $s->fresh()->streamAnnouncement() ?? [];
    }

    public function destroy(Request $r)
    {
        $this->currentSoldier()->update(['stream_title' => null, 'stream_at' => null, 'stream_platform' => null, 'stream_url' => null]);
        return response()->noContent();
    }
}
