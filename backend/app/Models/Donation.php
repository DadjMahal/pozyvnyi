<?php
namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Str;

class Donation extends Model
{
    protected $guarded = [];
    /** зміни оновлюють soldiers.updated_at → публічний кеш сторінки інвалідується */
    protected $touches = ['soldier'];

    protected function casts(): array
    {
        return ['occurred_at' => 'datetime', 'is_public' => 'boolean', 'meta' => 'array'];
    }

    public function soldier() { return $this->belongsTo(Soldier::class); }
    public function jar() { return $this->belongsTo(Jar::class); }
    public function intent() { return $this->belongsTo(DonationIntent::class, 'intent_id'); }
    public function goal() { return $this->belongsTo(Goal::class); }

    /** "Від: Олена Коваленко" -> "Олена К." (не зберігаємо повне ім'я платника) */
    public static function maskName(?string $description): ?string
    {
        $name = trim(preg_replace('/^(Від|From):\s*/iu', '', (string) $description));
        if ($name === '') return null;
        $parts = preg_split('/\s+/u', $name);
        $first = Str::limit($parts[0], 30, '');
        return isset($parts[1]) ? $first.' '.mb_substr($parts[1], 0, 1).'.' : $first;
    }

    public function publicName(): string
    {
        $i = $this->intent;
        if (! $i || $i->is_anonymous) return 'Анонім';
        return $i->donor_name ?: ($i->donor?->name ?? 'Донатер');
    }

    public function publicLabel(): string
    {
        $amount = '₴'.number_format($this->amount / 100, 0, ',', ' ');
        $label = $this->intent?->label;
        $suffix = $this->intent?->content_type ? ' · за контент' : '';
        return ($label ? $label.' · '.$amount : $amount).$suffix;
    }

    public function toApi(bool $admin = false): array
    {
        $data = [
            'id' => $this->id,
            'amount' => $this->amount,
            'occurredAt' => $this->occurred_at,
            'comment' => $this->comment,
            'from' => $this->counter_label,
            'source' => $this->source,
            'matchMethod' => $this->match_method,
            'confidence' => $this->match_confidence,
            'intent' => $this->intent ? [
                'code' => $this->intent->displayCode(),
                'label' => $this->intent->label,
                'donorName' => $this->intent->is_anonymous ? null : $this->intent->donor_name,
                'message' => $this->intent->message,
            ] : null,
            'goal' => $this->goal?->only(['id', 'title']),
            'jar' => $this->jar?->only(['id', 'title']),
        ];
        if ($admin) {
            $data['soldier'] = $this->soldier?->only(['id', 'slug', 'callsign']);
            $data['meta'] = $this->meta;
        }
        return $data;
    }
}
