<?php
namespace App\Models;

use App\Services\MediaSanitizer;
use Illuminate\Database\Eloquent\Model;

class ReportFile extends Model
{
    protected $guarded = [];

    public function toApi(): array
    {
        return ['id' => $this->id, 'kind' => $this->kind, 'url' => MediaSanitizer::url($this->path), 'mime' => $this->mime];
    }
}
