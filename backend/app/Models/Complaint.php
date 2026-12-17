<?php
namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Complaint extends Model
{
    protected $guarded = [];

    protected function casts(): array { return ['resolved_at' => 'datetime']; }

    public function reporter() { return $this->belongsTo(User::class, 'reporter_id'); }
    public function resolver() { return $this->belongsTo(User::class, 'resolver_id'); }
}
