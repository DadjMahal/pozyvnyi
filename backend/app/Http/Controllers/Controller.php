<?php
namespace App\Http\Controllers;

abstract class Controller
{
    protected function currentSoldier(): \App\Models\Soldier
    {
        $s = request()->user()?->soldier;
        abort_if(! $s, 403, 'Профіль військового не знайдено');
        return $s;
    }
}
