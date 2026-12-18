<?php
namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Link extends Model
{
    protected $guarded = [];

    public function toApi(): array
    {
        return ['id' => $this->id, 'emoji' => $this->emoji, 'title' => $this->title, 'url' => $this->url];
    }
}
