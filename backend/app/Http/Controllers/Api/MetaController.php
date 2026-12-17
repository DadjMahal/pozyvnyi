<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Setting;

class MetaController extends Controller
{
    /** Публічні метатеги сайту (для generateMetadata + OG-карток) */
    public function index()
    {
        return [
            'title' => (string) Setting::get('site_title', 'ПОЗИВНИЙ — донати військовим напряму'),
            'description' => (string) Setting::get('site_desc', 'Сторінки військових із банками monobank: контент, звіти, чат. Гроші йдуть напряму, кожна гривня — зі звітом.'),
            'og' => (string) Setting::get('site_og', ''),
        ];
    }
}
