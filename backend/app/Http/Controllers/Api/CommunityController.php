<?php
namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\ChatMessage;
use App\Models\ChatThread;
use App\Models\Complaint;
use App\Models\Post;
use App\Models\PostLike;
use App\Models\Report;
use App\Models\ReportConfirmation;
use App\Models\Soldier;
use App\Services\OpsecFilter;
use App\Services\TrustScoreService;
use Illuminate\Http\Request;

/** Дії донатера: лайки, підтвердження звітів, скарги, чат з військовим */
class CommunityController extends Controller
{
    public function like(Request $r, Post $post)
    {
        $like = PostLike::where(['post_id' => $post->id, 'user_id' => $r->user()->id])->first();
        if ($like) { $like->delete(); $post->decrement('likes_count'); }
        else { PostLike::create(['post_id' => $post->id, 'user_id' => $r->user()->id]); $post->increment('likes_count'); }
        return ['liked' => ! $like, 'likes' => $post->fresh()->likes_count];
    }

    public function confirmReport(Request $r, Report $report, TrustScoreService $trust)
    {
        $created = ReportConfirmation::firstOrCreate(['report_id' => $report->id, 'user_id' => $r->user()->id])->wasRecentlyCreated;
        if ($created) {
            $report->increment('confirmations_count');
            $trust->recalculate($report->soldier);
        }
        return ['confirmations' => $report->fresh()->confirmations_count, 'confirmed' => true];
    }

    public function complain(Request $r)
    {
        $data = $r->validate([
            'target_type' => 'required|in:soldier,report,post,message',
            'target_id' => 'required|integer',
            'reason' => 'required|in:fraud,no_report,opsec,abuse,other',
            'body' => 'nullable|string|max:2000',
        ]);
        Complaint::create($data + ['reporter_id' => $r->user()->id]);
        return response()->json(['ok' => true], 201);
    }

    /** «Знайшли помилку чи є пропозиція?» — зворотний зв'язок у скарги (адмінка бачить). */
    public function feedback(Request $r)
    {
        $d = $r->validate(['body' => 'required|string|min:5|max:2000', 'contact' => 'nullable|string|max:120']);
        Complaint::create([
            'target_type' => 'feedback', 'reason' => 'other',
            'body' => (($d['contact'] ?? null) ? "[контакт: {$d['contact']}] " : '').$d['body'],
            'reporter_id' => $r->user()?->id,
        ]);
        return response()->json(['ok' => true], 201);
    }

    // ---- чат: сторона донатера ----
    public function myChats(Request $r)
    {
        return ChatThread::where('user_id', $r->user()->id)
            ->with(['soldier:id,slug,callsign', 'lastMessage'])
            ->withCount(['messages as unread' => fn ($q) => $q->where('sender_id', '!=', $r->user()->id)->whereNull('read_at')])
            ->latest('last_message_at')->get()
            ->map(fn ($t) => ['id' => $t->id, 'soldier' => $t->soldier, 'last' => $t->lastMessage?->body, 'at' => $t->last_message_at, 'unread' => $t->unread_count]);
    }

    /** Глобальний SSE-потік нотифікацій: скільки непрочитаних + останнє повідомлення (для чат-дока на будь-якій сторінці) */
    public function notify(Request $r)
    {
        $u = $r->user();
        $threadIds = fn () => $u->role === 'soldier' && $u->soldier
            ? ChatThread::where('soldier_id', $u->soldier->id)->select('id')
            : ChatThread::where('user_id', $u->id)->select('id');

        return response()->stream(function () use ($u, $threadIds) {
            echo ": connected\n\n";
            $deadline = microtime(true) + 55;
            while (microtime(true) < $deadline && ! connection_aborted()) {
                $unread = ChatMessage::whereIn('thread_id', $threadIds())
                    ->where('sender_id', '!=', $u->id)->whereNull('read_at')->count();
                $last = $unread ? ChatMessage::whereIn('thread_id', $threadIds())
                    ->where('sender_id', '!=', $u->id)->whereNull('read_at')->latest()->first() : null;
                echo "event: notify\ndata: ".json_encode([
                    'unread' => $unread,
                    'last' => $last ? ['body' => mb_substr($last->body, 0, 90), 'at' => $last->created_at?->toIso8601String()] : null,
                ], JSON_UNESCAPED_UNICODE)."\n\n";
                @ob_flush(); flush();
                if (connection_aborted()) return;
                sleep(2);
            }
        }, 120, [
            'Content-Type' => 'text/event-stream; charset=UTF-8',
            'Cache-Control' => 'no-cache, private',
            'X-Accel-Buffering' => 'no',
        ]);
    }

    public function messages(Request $r, string $slug)
    {
        $thread = $this->thread($r, $slug);
        return $thread->messages()->latest()->limit(100)->get()->reverse()->values()->map->toApi($r->user()->id);
    }

    /** SSE-потік: нові повідомлення + драфт співрозмовника «в цибу-речення» (фішка проєкту: бачимо, що пишуть ДО відправки) */
    public function stream(Request $r, string $slug)
    {
        $thread = $this->thread($r, $slug);
        $after = max(0, (int) $r->query('after', 0));
        $me = $r->user()->id;
        $counterpartId = $thread->user_id === $me ? $thread->soldier?->user_id : $thread->user_id;
        $draftKey = "chat:draft:{$thread->id}:{$counterpartId}";

        return response()->stream(function () use ($thread, $after, $me, $draftKey) {
            $lastId = $after;
            $deadline = microtime(true) + 55; // віддаємо 55с, потім клієнт перепідключається
            echo ": connected\n\n";
            while (microtime(true) < $deadline && ! connection_aborted()) {
                // 1. нові повідомлення
                $new = $thread->messages()->where('id', '>', $lastId)->orderBy('id')->limit(20)->get();
                foreach ($new as $m) {
                    $lastId = $m->id;
                    echo "event: msg\ndata: ".json_encode($m->toApi($me), JSON_UNESCAPED_UNICODE)."\n\n";
                }
                // 2. драфт співрозмовника (фішка: бачимо текст ще до відправки)
                $draft = \Illuminate\Support\Facades\Cache::get($draftKey);
                echo "event: draft\ndata: ".json_encode(['text' => $draft], JSON_UNESCAPED_UNICODE)."\n\n";
                @ob_flush(); flush();
                if (connection_aborted()) return;
                sleep(1);
            }
            echo "event: reconnect\ndata: {}\n\n";
            @ob_flush(); flush();
        }, 120, [
            'Content-Type' => 'text/event-stream; charset=UTF-8',
            'Cache-Control' => 'no-cache, private',
            'X-Accel-Buffering' => 'no',
        ]);
    }

    /** Пінг «я печу» + драфт (живе попередження: адресат бачить текст ще до відправки) */
    public function typing(Request $r, string $slug)
    {
        $thread = $this->thread($r, $slug);
        $draft = (string) $r->validate(['draft' => 'nullable|string|max:300'])['draft'];
        \Illuminate\Support\Facades\Cache::put("chat:draft:{$thread->id}:{$r->user()->id}", mb_substr($draft, 0, 300), now()->addSeconds(6));
        return response()->noContent();
    }

    public function send(Request $r, string $slug, OpsecFilter $opsec)
    {
        $body = $r->validate(['body' => 'required|string|max:2000'])['body'];
        $opsec->assertClean($body);
        $thread = $this->thread($r, $slug);
        $msg = $thread->messages()->create(['sender_id' => $r->user()->id, 'body' => $body]);
        $thread->update(['last_message_at' => now()]);
        return response()->json($msg->toApi($r->user()->id), 201);
    }

    private function thread(Request $r, string $slug): ChatThread
    {
        // чат з будь-яким публічним військовим (draft теж — верифікація добровільна)
        $s = Soldier::where('slug', $slug)->whereNotIn('status', ['rejected', 'blocked'])->firstOrFail();
        abort_if($s->user_id === $r->user()->id, 422, 'Це ваша сторінка');
        return ChatThread::firstOrCreate(['soldier_id' => $s->id, 'user_id' => $r->user()->id]);
    }

    // ---- чат: сторона військового ----
    public function soldierThreads(Request $r)
    {
        return ChatThread::where('soldier_id', $this->currentSoldier()->id)
            ->with(['user:id,name', 'lastMessage'])
            ->withCount(['messages as unread' => fn ($q) => $q->where('sender_id', '!=', auth()->id())->whereNull('read_at')])
            ->latest('last_message_at')->get()
            ->map(fn ($t) => ['id' => $t->id, 'user' => $t->user?->name, 'last' => $t->lastMessage?->body, 'at' => $t->last_message_at, 'unread' => $t->unread_count]);
    }

    public function soldierMessages(Request $r, ChatThread $thread)
    {
        abort_if($thread->soldier_id !== $this->currentSoldier()->id, 404);
        $thread->messages()->where('sender_id', '!=', $r->user()->id)->whereNull('read_at')->update(['read_at' => now()]);
        return $thread->messages()->latest()->limit(100)->get()->reverse()->values()->map->toApi($r->user()->id);
    }

    public function soldierReply(Request $r, ChatThread $thread, OpsecFilter $opsec)
    {
        abort_if($thread->soldier_id !== $this->currentSoldier()->id, 404);
        $body = $r->validate(['body' => 'required|string|max:2000'])['body'];
        $opsec->assertClean($body);
        $msg = $thread->messages()->create(['sender_id' => $r->user()->id, 'body' => $body]);
        $thread->update(['last_message_at' => now()]);
        return response()->json($msg->toApi($r->user()->id), 201);
    }
}
