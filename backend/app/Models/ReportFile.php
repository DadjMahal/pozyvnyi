<?php
namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Storage;

class ReportFile extends Model
{
    protected $guarded = [];
    protected $touches = ['report'];

    public function report() { return $this->belongsTo(Report::class); }

    public function toApi(): array
    {
        return ['id' => $this->id, 'kind' => $this->kind, 'url' => Storage::disk('public')->url($this->path), 'mime' => $this->mime];
    }
}
