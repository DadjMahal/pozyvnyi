<?php
namespace App\Http\Controllers\Api\Me;

use App\Http\Controllers\Controller;
use App\Models\FunItem;
use App\Models\Goal;
use App\Models\Link;
use App\Models\Post;
use App\Models\Report;
use App\Services\MediaSanitizer;
use App\Services\OpsecFilter;
use App\Services\TrustScoreService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/** Контент сторінки: смаколики, збори, посилання, пости, звіти */
class ContentController extends Controller
{
    public function __construct(private MediaSanitizer $sanitizer) {}

    // ---- смаколики ----
    public function storeFun(Request $r)
    {
        $d = $r->validate(['emoji' => 'required|string|max:16', 'title' => 'required|string|max:40', 'price' => 'required|numeric|min:10|max:100000', 'jar_id' => 'nullable|integer']);
        $s = $this->currentSoldier();
        abort_if($s->funItems()->count() >= 12, 422, 'Максимум 12 смаколиків');
        $item = $s->funItems()->create(['emoji' => $d['emoji'], 'title' => $d['title'], 'price' => (int) round($d['price'] * 100),
            'jar_id' => $this->ownJar($d['jar_id'] ?? null), 'sort' => $s->funItems()->count()]);
        return response()->json($item->toApi(), 201);
    }

    public function destroyFun(FunItem $item)
    {
        abort_if($item->soldier_id !== $this->currentSoldier()->id, 404);
        $item->delete();
        return response()->noContent();
    }

    // ---- збори ----
    public function storeGoal(Request $r)
    {
        $d = $r->validate(['title' => 'required|string|max:80', 'description' => 'nullable|string|max:255', 'target' => 'required|numeric|min:100|max:50000000',
            'urgent' => 'boolean', 'jar_id' => 'nullable|integer']);
        $goal = $this->currentSoldier()->goals()->create(['title' => $d['title'], 'description' => $d['description'] ?? null,
            'target' => (int) round($d['target'] * 100), 'is_urgent' => $d['urgent'] ?? false, 'jar_id' => $this->ownJar($d['jar_id'] ?? null)]);
        return response()->json($goal->toApi(), 201);
    }

    public function updateGoal(Request $r, Goal $goal)
    {
        abort_if($goal->soldier_id !== $this->currentSoldier()->id, 404);
        $d = $r->validate(['title' => 'sometimes|string|max:80', 'description' => 'nullable|string|max:255', 'urgent' => 'sometimes|boolean']);
        $goal->update(array_filter(['title' => $d['title'] ?? null, 'description' => $d['description'] ?? null, 'is_urgent' => $d['urgent'] ?? null], fn ($v) => $v !== null));
        return $goal->toApi();
    }

    public function closeGoal(Goal $goal, TrustScoreService $trust)
    {
        abort_if($goal->soldier_id !== $this->currentSoldier()->id, 404);
        $goal->update(['status' => 'closed', 'closed_at' => now()]);
        $trust->recalculate($goal->soldier);
        return $goal->toApi();
    }

    // ---- посилання ----
    public function storeLink(Request $r)
    {
        $d = $r->validate(['emoji' => 'nullable|string|max:16', 'title' => 'required|string|max:60', 'url' => 'required|url:https|max:512']);
        $s = $this->currentSoldier();
        abort_if($s->links()->count() >= 15, 422, 'Максимум 15 посилань');
        return response()->json($s->links()->create($d + ['sort' => $s->links()->count()])->toApi(), 201);
    }

    public function destroyLink(Link $link)
    {
        abort_if($link->soldier_id !== $this->currentSoldier()->id, 404);
        $link->delete();
        return response()->noContent();
    }

    // ---- пости ----
    public function storePost(Request $r, OpsecFilter $opsec)
    {
        $d = $r->validate([
            'body' => 'nullable|required_without:media|string|max:3000',
            'media' => 'nullable|array|max:6',
            'media.*' => 'file|mimetypes:image/jpeg,image/png,image/webp,video/mp4|max:51200',
        ]);
        $opsec->assertClean($d['body'] ?? null);
        $s = $this->currentSoldier();
        $paths = []; $types = [];
        foreach ($r->file('media', []) as $file) {
            $clean = $this->sanitizer->clean($file, "posts/{$s->id}");
            $paths[] = $clean;
            $types[] = str_starts_with($file->getMimeType(), 'video') ? 'video' : 'photo';
        }
        $post = $s->posts()->create([
            'body' => $d['body'] ?? '',
            'media_path' => $paths[0] ?? null,
            'media_type' => $types[0] ?? null,
            'media_paths' => $paths ?: null,
            'media_types' => $types ?: null,
        ]);
        return response()->json(Post::apiBatch([$post], $r->user()->id)[$post->id], 201);
    }

    public function destroyPost(Post $post)
    {
        abort_if($post->soldier_id !== $this->currentSoldier()->id, 404);
        $post->delete();
        return response()->noContent();
    }

    // ---- звіти ----

    public function storeReport(Request $r, TrustScoreService $trust)
    {
        $d = $r->validate([
            'goal_id' => 'required|integer',
            'title' => 'nullable|string|max:120',
            'body' => 'required|string|max:5000',
            'spent' => 'required|numeric|min:0',
            'receipts' => 'nullable|array|max:10',
            'receipts.*' => 'file|mimes:jpg,jpeg,png,pdf|max:10240',
            'photos' => 'nullable|array|max:10',
            'photos.*' => 'image|max:10240',
        ]);
        $s = $this->currentSoldier();
        $goal = $s->goals()->findOrFail($d['goal_id']);
        abort_if($goal->report()->exists(), 422, 'Звіт по цьому збору вже опубліковано');

        $report = DB::transaction(function () use ($r, $d, $s, $goal) {
            if ($goal->status !== 'closed') $goal->update(['status' => 'closed', 'closed_at' => now()]);
            $report = Report::create([
                'soldier_id' => $s->id, 'goal_id' => $goal->id, 'title' => $d['title'] ?? $goal->title, 'body' => $d['body'],
                'raised' => $goal->raised, 'spent' => (int) round($d['spent'] * 100), 'published_at' => now(),
            ]);
            foreach (['receipts' => 'receipt', 'photos' => 'photo'] as $field => $kind) {
                foreach ($r->file($field, []) as $file) {
                    $report->files()->create(['path' => $this->sanitizer->clean($file, "reports/{$s->id}"), 'mime' => $file->getMimeType(), 'kind' => $kind]);
                }
            }
            return $report;
        });
        $before = $s->trust_score;
        $trust->recalculate($s);
        return response()->json(['report' => $report->load('files')->toApi(), 'trustDelta' => $s->fresh()->trust_score - $before], 201);
    }

    private function ownJar(?int $jarId): ?int
    {
        if (! $jarId) return null;
        abort_if(! $this->currentSoldier()->jars()->whereKey($jarId)->exists(), 422, 'Банка не знайдена');
        return $jarId;
    }
}
