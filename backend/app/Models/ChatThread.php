<?php
namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class ChatThread extends Model
{
    protected $guarded = [];

    protected function casts(): array { return ['last_message_at' => 'datetime']; }

    public function soldier() { return $this->belongsTo(Soldier::class); }
    public function user() { return $this->belongsTo(User::class); }
    public function messages() { return $this->hasMany(ChatMessage::class, 'thread_id'); }
    public function lastMessage() { return $this->hasOne(ChatMessage::class, 'thread_id')->latestOfMany(); }
}
