<?php
namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class ChatMessage extends Model
{
    protected $guarded = [];

    protected function casts(): array { return ['read_at' => 'datetime']; }

    public function thread() { return $this->belongsTo(ChatThread::class, 'thread_id'); }

    public function toApi(int $viewerId): array
    {
        return ['id' => $this->id, 'mine' => $this->sender_id === $viewerId, 'body' => $this->body, 'read' => $this->read_at !== null, 'createdAt' => $this->created_at];
    }
}
