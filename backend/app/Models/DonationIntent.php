<?php
namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class DonationIntent extends Model
{
    protected $guarded = [];
    private const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // без 0/O, 1/I/L

    protected function casts(): array
    {
        return [
            'is_anonymous' => 'boolean', 'source' => 'array',
            'opened_at' => 'datetime', 'matched_at' => 'datetime', 'expires_at' => 'datetime',
        ];
    }

    public function soldier() { return $this->belongsTo(Soldier::class); }
    public function jar() { return $this->belongsTo(Jar::class); }
    public function donation() { return $this->belongsTo(Donation::class); }
    public function donor() { return $this->belongsTo(User::class, 'donor_user_id'); }

    public static function uniqueCode(): string
    {
        do {
            $code = '';
            for ($i = 0; $i < 5; $i++) {
                $code .= self::ALPHABET[random_int(0, strlen(self::ALPHABET) - 1)];
            }
        } while (self::where('code', $code)->exists());
        return $code;
    }

    public function displayCode(): string { return 'PZ-'.$this->code; }

    /** Публічна відповідь для донатера (без персональних даних) */
    public function toApi(): array
    {
        return [
            'code' => $this->displayCode(),
            'status' => $this->status,
            'label' => $this->label,
            'expectedAmount' => $this->expected_amount,
            'suggestedAmount' => $this->suggested_amount,
            'comment' => $this->comment,
            'jarUrl' => $this->jar_url,
            'expiresAt' => $this->expires_at,
            'matchedAt' => $this->matched_at,
            'amount' => $this->donation?->amount,
        ];
    }

    public function toAdmin(): array
    {
        return $this->toApi() + [
            'id' => $this->id,
            'soldier' => $this->soldier?->only(['id', 'slug', 'callsign']),
            'targetType' => $this->target_type,
            'donorName' => $this->donor_name,
            'anonymous' => $this->is_anonymous,
            'createdAt' => $this->created_at,
            'openedAt' => $this->opened_at,
            'donationId' => $this->donation_id,
        ];
    }
}
