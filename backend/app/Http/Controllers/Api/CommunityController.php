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
use App\Models\User;
use App\Services\ChatState;
use App\Services\OpsecFilter;
use App\Services\TrustScoreService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;

/** Лайки, підтвердження звітів, скарги, фідбек і чат (спільний для донатера й військового) */
class CommunityController extends Controller
{
    private const SSE_HEADERS = [
        'Content-Type' => 'text/event-stream; charset=UTF-8',
        'Cache-Control' => 'no-cache, private',
        'X-Accel-Buffering' => 'no',
    ];

    public function like(Request $r, Post $post)
    {
        $uid = $r->user()->id;
        $deleted = PostLike::where(['post_id' => $post->id, 'user_id' => $uid])->delete();
        if ($deleted) $post->decrement('likes_count');
        else { PostLike::create(['post_id' => $post->id, 'user_id' => $uid]); $post->increment('likes_count'); }
        $post->touch(); // інвалідує публічний кеш сторінки
        return ['liked' => ! $deleted, 'likes' => (int) $post->fresh()->likes_count];
    }

    public function confirmReport(Request $r, Report $report, TrustScoreService $trust)
    {
        $created = ReportConfirmation::firstOrCreate(['report_id' => $report->id, 'user_id' => $r->user()->id])->wasRecentlyCreated;
        if ($created) {
            $report->increment('confirmations_count');
            $report->touch();
            $trust->recalculate($report->soldier);
        }
        return ['confirmations' => (int) $report->fresh()->confirmations_count, 'confirmed' => true];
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
            'reporter_id' => $r->user('sanctum')?->id,
        ]);
        return response()->json(['ok' => true], 201);
    }

    // ================= ЧАТ =================
    // Один набір ендпоінтів для обох учасників. Фішка: співрозмовник бачить текст ДО відправки.

    /** Усі мої треди (як донатер і як військовий) */
    public function chats(Request $r)
    {
        $me = $r->user();
        $soldierId = $me->soldier?->id;
        return ChatThread::query()
            ->where(fn ($q) => $q->where('user_id', $me->id)->when($soldierId, fn ($q) => $q->orWhere('soldier_id', $soldierId)))
            ->with(['soldier:id,slug,callsign,user_id,avatar_path', 'user:id,name', 'lastMessage'])
            ->withCount(['messages as unread' => fn ($q) => $q->where('sender_id', '!=', $me->id)->whereNull('read_at')])
            ->orderByDesc('last_message_at')->limit(100)->get()
            ->map(fn (ChatThread $t) => $this->threadApi($t, $me->id))->values();
    }

    /** Відкрити (або створити) тред з військовим за слагом — кнопка «Написати» */
    public function open(Request $r, string $slug)
    {
        $s = Soldier::where('slug', $slug)->whereNotIn('status', ['rejected', 'blocked'])->firstOrFail();
        abort_if($s->user_id === $r->user()->id, 422, 'Це ваша сторінка');
        $t = ChatThread::firstOrCreate(['soldier_id' => $s->id, 'user_id' => $r->user()->id]);
        return $this->threadApi($t->load(['soldier', 'user', 'lastMessage']), $r->user()->id);
    }

    public function messages(Request $r, ChatThread $thread)
    {
        $me = $this->participant($r, $thread);
        $before = (int) $r->query('before', 0);
        $msgs = $thread->messages()->when($before, fn ($q) => $q->where('id', '<', $before))
            ->latest('id')->limit(50)->get()->reverse()->values();
        $this->markRead($thread, $me);
        return [
            'messages' => $msgs->map->toApi($me),
            'seen' => $this->seenUpTo($thread, $me),
            'hasMore' => $msgs->count() === 50,
        ];
    }

    public function send(Request $r, ChatThread $thread, OpsecFilter $opsec)
    {
        $me = $this->participant($r, $thread);
        $d = $r->validate(['body' => 'required|string|max:2000', 'client_id' => 'nullable|string|max:40']);
        $body = trim($d['body']);
        abort_if($body === '', 422, 'Порожнє повідомлення');
        $opsec->assertClean($body);
        $msg = $thread->messages()->create(['sender_id' => $me, 'body' => $body]);
        $thread->update(['last_message_at' => now()]);
        ChatState::clearDraft($thread->id, $me);
        ChatState::bump($thread->id, $this->peerId($thread, $me));
        return response()->json($msg->toApi($me) + ['clientId' => $d['client_id'] ?? null], 201);
    }

    /** Жива чернетка: адресат бачить, що ви пишете (і що стираєте) */
    public function draft(Request $r, ChatThread $thread)
    {
        $me = $this->participant($r, $thread);
        $text = (string) ($r->validate(['text' => 'nullable|string|max:2000'])['text'] ?? '');
        ChatState::setDraft($thread->id, $me, $text);
        ChatState::touch($me, $thread->id);
        return response()->noContent();
    }

    /**
     * SSE треду: msg · draft · presence · seen.
     * Цикл читає лише кеш; БД — тільки коли змінилась версія треду. 25 с, далі клієнт перепідключається.
     */
    public function stream(Request $r, ChatThread $thread)
    {
        $me = $this->participant($r, $thread);
        $peer = $this->peerId($thread, $me);
        $after = max(0, (int) $r->query('after', 0));

        return response()->stream(function () use ($thread, $me, $peer, $after) {
            $lastId = $after; $ver = null; $draftKey = null; $presence = null; $seen = null; $tick = 0;
            $deadline = microtime(true) + 25;
            echo ": ok\n\n"; @ob_flush(); flush();
            while (microtime(true) < $deadline && ! connection_aborted()) {
                if ($tick % 8 === 0) ChatState::touch($me, $thread->id);
                $v = ChatState::version($thread->id);
                if ($v !== $ver) {
                    $ver = $v;
                    $new = ChatMessage::where('thread_id', $thread->id)->where('id', '>', $lastId)->orderBy('id')->limit(50)->get();
                    foreach ($new as $m) { $lastId = $m->id; $this->emit('msg', $m->toApi($me)); }
                    if ($new->contains(fn ($m) => $m->sender_id !== $me)) $this->markRead($thread, $me);
                    $s = $this->seenUpTo($thread, $me);
                    if ($s !== $seen) { $seen = $s; $this->emit('seen', ['id' => $s]); }
                }
                $d = ChatState::draft($thread->id, $peer);
                $k = $d ? $d['at'].'|'.mb_strlen($d['t']) : '';
                if ($k !== $draftKey) { $draftKey = $k; $this->emit('draft', ['text' => $d['t'] ?? '', 'at' => $d['at'] ?? 0]); }
                $p = ChatState::presence($peer, $thread->id);
                if ($p !== $presence) { $presence = $p; $this->emit('presence', ['state' => $p]); }
                if (++$tick % 30 === 0) echo ": ping\n\n";
                @ob_flush(); flush();
                usleep(350000);
            }
            $this->emit('reconnect', []);
            @ob_flush(); flush();
        }, 200, self::SSE_HEADERS);
    }

    /** Глобальний SSE: лічильник непрочитаних (для чат-дока на будь-якій сторінці) */
    public function notify(Request $r)
    {
        $u = $r->user();
        return response()->stream(function () use ($u) {
            $last = null; $tick = 0;
            $deadline = microtime(true) + 25;
            echo ": ok\n\n"; @ob_flush(); flush();
            while (microtime(true) < $deadline && ! connection_aborted()) {
                if ($tick % 4 === 0) ChatState::touch($u->id);
                $v = ChatState::userVersion($u->id);
                if ($v !== $last) {
                    $last = $v;
                    $q = $this->unreadQuery($u);
                    $count = (clone $q)->count();
                    $lastMsg = $count ? $q->latest('id')->first() : null;
                    $this->emit('notify', [
                        'unread' => $count,
                        'last' => $lastMsg ? ['body' => mb_substr($lastMsg->body, 0, 90), 'thread' => $lastMsg->thread_id] : null,
                    ]);
                }
                if (++$tick % 12 === 0) echo ": ping\n\n";
                @ob_flush(); flush();
                sleep(1);
            }
            $this->emit('reconnect', []);
        }, 200, self::SSE_HEADERS);
    }

    // ---- службові ----
    private function participant(Request $r, ChatThread $t): int
    {
        $uid = $r->user()->id;
        abort_unless($t->user_id === $uid || $t->soldier?->user_id === $uid, 404);
        return $uid;
    }

    private function peerId(ChatThread $t, int $me): ?int
    {
        return $t->user_id === $me ? $t->soldier?->user_id : $t->user_id;
    }

    private function markRead(ChatThread $t, int $me): void
    {
        $n = $t->messages()->where('sender_id', '!=', $me)->whereNull('read_at')->update(['read_at' => now()]);
        if ($n) ChatState::bump($t->id, $me, $this->peerId($t, $me));
    }

    /** Останнє моє повідомлення, яке співрозмовник уже прочитав */
    private function seenUpTo(ChatThread $t, int $me): int
    {
        return (int) $t->messages()->where('sender_id', $me)->whereNotNull('read_at')->max('id');
    }

    private function unreadQuery(User $u)
    {
        $sid = $u->soldier?->id;
        $threads = ChatThread::where('user_id', $u->id)->when($sid, fn ($q) => $q->orWhere('soldier_id', $sid))->select('id');
        return ChatMessage::whereIn('thread_id', $threads)->where('sender_id', '!=', $u->id)->whereNull('read_at');
    }

    private function threadApi(ChatThread $t, int $me): array
    {
        $iAmDonor = $t->user_id === $me;
        $s = $t->soldier;
        $peer = $iAmDonor
            ? ['name' => $s?->callsign ?? 'Військовий', 'slug' => $s?->slug, 'avatar' => $s?->avatar_path ? Storage::disk('public')->url($s->avatar_path) : null]
            : ['name' => $t->user?->name ?? 'Донатер', 'slug' => null, 'avatar' => null];
        $last = $t->lastMessage;
        return [
            'id' => $t->id,
            'peer' => $peer + ['presence' => ChatState::presence($this->peerId($t, $me), $t->id)],
            'last' => $last ? ['body' => mb_substr($last->body, 0, 120), 'mine' => $last->sender_id === $me] : null,
            'at' => $t->last_message_at,
            'unread' => (int) ($t->unread ?? 0),
        ];
    }

    private function emit(string $event, array $data): void
    {
        echo "event: $event\ndata: ".json_encode($data, JSON_UNESCAPED_UNICODE)."\n\n";
    }
}
