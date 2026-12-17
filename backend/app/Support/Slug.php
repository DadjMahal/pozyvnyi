<?php
namespace App\Support;

use App\Models\Soldier;

class Slug
{
    private const MAP = ['а'=>'a','б'=>'b','в'=>'v','г'=>'h','ґ'=>'g','д'=>'d','е'=>'e','є'=>'ie','ж'=>'zh','з'=>'z','и'=>'y','і'=>'i','ї'=>'i','й'=>'i','к'=>'k','л'=>'l','м'=>'m','н'=>'n','о'=>'o','п'=>'p','р'=>'r','с'=>'s','т'=>'t','у'=>'u','ф'=>'f','х'=>'kh','ц'=>'ts','ч'=>'ch','ш'=>'sh','щ'=>'shch','ь'=>'','ю'=>'iu','я'=>'ia','ы'=>'y','э'=>'e','ё'=>'io','ъ'=>''];

    public static function make(string $callsign): string
    {
        $s = strtr(mb_strtolower($callsign), self::MAP);
        $s = substr(preg_replace('/[^a-z0-9]+/', '', $s), 0, 20) ?: 'soldier';
        $base = $s; $n = 2;
        while (in_array($s, config('pozyvnyi.reserved_slugs'), true) || Soldier::where('slug', $s)->exists()) {
            $s = $base.$n++;
        }
        return $s;
    }
}
