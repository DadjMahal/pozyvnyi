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
use Illuminate\Support\Facades\Cache;

/** Дії донатера: лайки, підтвердження звітів, скарги, чат з військовим */
class CommunityController extends Controller
{
    public function like(Request $r, Post $post)
    {
        $key = ['post_id' => $post->id, 'user_id' => $r->user()->id];
        $liked = ! PostLike::where($key)->delete();
        if ($liked) PostLike::firstOrCreate($key);
        // лічильник рахуємо з таблиці — подвійний тап не «розʼїжджається»
        $post->update(['likes_count' => $likes = PostLike::where('post_id', $post->id)->count()]);
        return ['liked' => $liked, 'likes' => $likes];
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

    // ---- чат: одна логіка для обох сторін (донатер ↔ військовий) ----
    private const SSE = ['Content-Type' => 'text/event-stream; charset=UTF-8', 'Cache-Control' => 'no-cache, private', 'X-Accel-Buffering' => 'no'];

    /** Усі мої треди: де я донатер і (для військового) де пишуть мені */
    public function threads(Request $r)
    {
        $me = $r->user()->id;
        return $this->myThreads($r)
            ->with(['soldier:id,user_id,slug,callsign,avatar_path', 'user:id,name', 'lastMessage'])
            ->withCount(['messages as unread' => fn ($q) => $q->where('sender_id', '!=', $me)->whereNull('read_at')])
            ->orderByDesc('last_message_at')->limit(100)->get()
            ->map(fn (ChatThread $t) => $this->summary($t, $me));
    }

    /** Донатер відкриває (або створює) тред з військовим */
    public function open(Request $r, string $slug)
    {
        // чат з будь-яким публічним військовим (draft теж — верифікація добровільна)
        $s = Soldier::where('slug', $slug)->whereNotIn('status', ['rejected', 'blocked'])->firstOrFail();
        abort_if($s->user_id === $r->user()->id, 422, 'Це ваша сторінка');
        $t = ChatThread::firstOrCreate(['soldier_id' => $s->id, 'user_id' => $r->user()->id]);
        return $this->summary($t->setRelation('soldier', $s), $r->user()->id);
    }

    public function messages(Request $r, ChatThread $thread)
    {
        $me = $this->member($r, $thread);
        $this->markRead($thread, $me);
        $before = (int) $r->query('before', 0);
        $list = $thread->messages()->when($before, fn ($q) => $q->where('id', '<', $before))->latest('id')->limit(50)->get()->reverse()->values();
        return ['messages' => $list->map->toApi($me), 'more' => $list->count() === 50, 'peerReadId' => $this->peerReadId($thread, $me)];
    }

    /**
     * SSE-потік треду: нові повідомлення, позначки «прочитано» і живий драфт співрозмовника
     * (фішка проєкту: адресат бачить текст ще ДО відправки — і те, як його стирають).
     * Події шлемо лише при змінах; між ними — один запит у кеш на тік.
     */
    public function stream(Request $r, ChatThread $thread)
    {
        $me = $this->member($r, $thread);
        $peer = $this->peerId($thread, $me);
        $lastId = max(0, (int) $r->query('after', 0));
        $verKey = "chat:v:{$thread->id}";
        $draftKey = "chat:draft:{$thread->id}:{$peer}";

        return response()->stream(function () use ($thread, $me, $lastId, $verKey, $draftKey) {
            @set_time_limit(70);
            $send = function (string $event, array $data) { echo "event: {$event}\ndata: ".json_encode($data, JSON_UNESCAPED_UNICODE)."\n\n"; };
            $deadline = microtime(true) + 55; // 55с, далі клієнт перепідключається
            $ver = false; $draft = false; $readId = -1; $tick = 0;
            echo ": connected\n\n";
            while (microtime(true) < $deadline && ! connection_aborted()) {
                $c = Cache::many([$verKey, $draftKey]);
                // у БД ходимо лише коли тред змінився (або раз на ~6с — страховка, якщо кеш не спільний)
                if ($c[$verKey] !== $ver || $tick % 10 === 0) {
                    $ver = $c[$verKey];
                    foreach ($thread->messages()->where('id', '>', $lastId)->orderBy('id')->limit(50)->get() as $m) {
                        $lastId = $m->id;
                        $send('msg', $m->toApi($me));
                    }
                    $this->markRead($thread, $me); // потік відкритий = я читаю
                    if (($p = $this->peerReadId($thread, $me)) !== $readId) $send('read', ['id' => $readId = $p]);
                }
                $d = $c[$draftKey] ?: ['text' => '', 'state' => 'idle'];
                if ($d !== $draft) $send('draft', $draft = $d);
                elseif ($tick % 20 === 19) echo ": ping\n\n";
                @ob_flush(); flush();
                $tick++;
                usleep(600000);
            }
            $send('reconnect', []);
            @ob_flush(); flush();
        }, 200, self::SSE);
    }

    /** Живий драфт: текст + стан (typing | erasing | paused | erased). Порожній текст без erased = драфту немає. */
    public function typing(Request $r, ChatThread $thread)
    {
        $me = $this->member($r, $thread);
        $text = mb_substr((string) $r->input('draft', ''), 0, 300);
        $state = in_array($r->input('state'), ['typing', 'erasing', 'paused', 'erased'], true) ? $r->input('state') : 'typing';
        $key = "chat:draft:{$thread->id}:{$me}";
        if ($text === '' && $state !== 'erased') Cache::forget($key);
        else Cache::put($key, ['text' => $text, 'state' => $state], $state === 'erased' ? 4 : 10);
        return response()->noContent();
    }

    public function send(Request $r, ChatThread $thread, OpsecFilter $opsec)
    {
        $me = $this->member($r, $thread);
        $body = trim($r->validate(['body' => 'required|string|max:2000'])['body']);
        $opsec->assertClean($body);
        $msg = $thread->messages()->create(['sender_id' => $me, 'body' => $body]);
        $thread->update(['last_message_at' => now()]);
        Cache::forget("chat:draft:{$thread->id}:{$me}");
        $this->bump($thread, $this->peerId($thread, $me));
        return response()->json($msg->toApi($me), 201);
    }

    /** Глобальний SSE: кількість непрочитаних для бейджа чат-дока. Шле подію лише при зміні. */
    public function notify(Request $r)
    {
        $me = $r->user()->id;
        $ids = $this->myThreads($r)->select('id');
        return response()->stream(function () use ($me, $ids) {
            @set_time_limit(70);
            $deadline = microtime(true) + 55;
            $ver = false; $unread = -1; $tick = 0;
            echo ": connected\n\n";
            while (microtime(true) < $deadline && ! connection_aborted()) {
                $v = Cache::get("chat:n:{$me}");
                if ($v !== $ver || $tick % 8 === 0) {
                    $ver = $v;
                    $n = ChatMessage::whereIn('thread_id', clone $ids)->where('sender_id', '!=', $me)->whereNull('read_at')->count();
                    if ($n !== $unread) echo "event: notify\ndata: ".json_encode(['unread' => $unread = $n])."\n\n";
                }
                if ($tick % 10 === 9) echo ": ping\n\n";
                @ob_flush(); flush();
                $tick++;
                usleep(1500000);
            }
        }, 200, self::SSE);
    }

    private function myThreads(Request $r)
    {
        $u = $r->user();
        $sid = $u->soldier?->id;
        return ChatThread::where(fn ($q) => $q->where('user_id', $u->id)->when($sid, fn ($w) => $w->orWhere('soldier_id', $sid)));
    }

    /** Перевірка участі; повертає id поточного користувача */
    private function member(Request $r, ChatThread $t): int
    {
        $me = $r->user()->id;
        abort_unless($t->user_id === $me || $t->soldier?->user_id === $me, 404);
        return $me;
    }

    private function peerId(ChatThread $t, int $me): int
    {
        return $t->user_id === $me ? (int) $t->soldier?->user_id : $t->user_id;
    }

    private function summary(ChatThread $t, int $me): array
    {
        $donor = $t->user_id === $me; // я — донатер у цьому треді, співрозмовник — військовий
        $last = $t->relationLoaded('lastMessage') ? $t->lastMessage : null;
        return [
            'id' => $t->id,
            'title' => ($donor ? $t->soldier?->callsign : $t->user?->name) ?? 'Користувач',
            'slug' => $donor ? $t->soldier?->slug : null,
            'avatarUrl' => $donor ? $t->soldier?->mediaUrl('avatar') : null,
            'last' => $last ? mb_substr($last->body, 0, 80) : null,
            'lastMine' => $last?->sender_id === $me,
            'at' => $t->last_message_at,
            'unread' => (int) ($t->unread ?? 0),
        ];
    }

    private function markRead(ChatThread $t, int $me): void
    {
        if ($t->messages()->where('sender_id', '!=', $me)->whereNull('read_at')->update(['read_at' => now()])) {
            $this->bump($t, $me); // співрозмовник побачить ✓✓, мій бейдж — зменшиться
        }
    }

    /** id мого останнього повідомлення, яке співрозмовник уже прочитав */
    private function peerReadId(ChatThread $t, int $me): int
    {
        return (int) $t->messages()->where('sender_id', $me)->whereNotNull('read_at')->max('id');
    }

    /** Сигнал потокам: тред змінився (+ перерахувати бейдж користувача) */
    private function bump(ChatThread $t, int $notifyUser): void
    {
        $v = (string) hrtime(true);
        Cache::put("chat:v:{$t->id}", $v, 86400);
        Cache::put("chat:n:{$notifyUser}", $v, 86400);
    }
}
