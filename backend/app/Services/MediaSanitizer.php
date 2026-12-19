<?php

namespace App\Services;

use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Process;
use Illuminate\Support\Facades\Storage;

/**
 * Стрип метаданих із медіа (безпека військових: EXIF може містити GPS, модель пристрою, час).
 * Фото — перекодування через GD (чистий піксель-буфер, жодних метаданих).
 * Відео — ремукс через ffmpeg без перекодування (-map_metadata -1): швидко і без втрати якості.
 * Якщо очистити не вдалося — файл НЕ зберігається (краще помилка, ніж геомітка у відкритому доступі).
 *
 * Назва фото несе розміри і середній колір: `{hash}_{w}x{h}_{rrggbb}[_t].jpg`. Фронтенд читає їх з URL —
 * HTML знає пропорції ще до завантаження (сторінка не «стрибає»), а плейсхолдер має колір самого фото.
 * `_t` означає, що поруч лежить мініатюра `….s.jpg` (для сіток і телефонів — через srcset).
 */
class MediaSanitizer
{
    private const MAX_SIDE = 2560;
    private const THUMB_SIDE = 480;

    /** Публічний URL файлу з public-диска (null → null) */
    public static function url(?string $path): ?string
    {
        return $path ? Storage::disk('public')->url($path) : null;
    }

    /** Видалити файл(и) разом із мініатюрами */
    public static function delete(string|array|null $paths): void
    {
        $all = [];
        foreach (array_filter((array) $paths) as $p) {
            $all[] = $p;
            if (str_ends_with($p, '_t.jpg')) $all[] = substr($p, 0, -4).'.s.jpg';
        }
        if ($all) Storage::disk('public')->delete($all);
    }

    /** Повертає шлях до чистого файлу в public-диску */
    public function clean(UploadedFile $file, string $dir): string
    {
        $mime = $file->getMimeType() ?? '';
        if (str_starts_with($mime, 'image/')) return $this->cleanImage($file, $dir, $mime);
        if (str_starts_with($mime, 'video/')) return $this->cleanVideo($file, $dir);
        return $file->store($dir, 'public'); // pdf-чеки: гео там немає
    }

    private function cleanImage(UploadedFile $file, string $dir, string $mime): string
    {
        $src = @imagecreatefromstring((string) file_get_contents($file->getRealPath()));
        abort_if($src === false, 422, 'Не вдалося обробити зображення — спробуйте JPG або PNG');

        // орієнтація з EXIF зникає разом із метаданими — переносимо її в пікселі
        $o = $mime === 'image/jpeg' && function_exists('exif_read_data') ? (int) (@exif_read_data($file->getRealPath())['Orientation'] ?? 1) : 1;
        if ($angle = [3 => 180, 6 => -90, 8 => 90][$o] ?? 0) $src = imagerotate($src, $angle, 0);

        [$w, $h] = [imagesx($src), imagesy($src)];
        $k = min(1, self::MAX_SIDE / max($w, $h));
        [$nw, $nh] = [max(1, (int) round($w * $k)), max(1, (int) round($h * $k))];
        // біла підкладка (jpeg без альфи) + зменшення завеликих фото
        $out = imagecreatetruecolor($nw, $nh);
        imagefill($out, 0, 0, imagecolorallocate($out, 255, 255, 255));
        imagecopyresampled($out, $src, 0, 0, 0, 0, $nw, $nh, $w, $h);

        // середній колір фото — для плейсхолдера
        $px = imagecreatetruecolor(1, 1);
        imagecopyresampled($px, $out, 0, 0, 0, 0, 1, 1, $nw, $nh);
        $color = sprintf('%06x', imagecolorat($px, 0, 0) & 0xFFFFFF);

        $thumb = max($nw, $nh) > self::THUMB_SIDE * 1.25;
        $path = sprintf('%s/%s_%dx%d_%s%s.jpg', $dir, bin2hex(random_bytes(8)), $nw, $nh, $color, $thumb ? '_t' : '');
        Storage::disk('public')->put($path, $this->jpeg($out, 86));
        if ($thumb) {
            $t = self::THUMB_SIDE / max($nw, $nh);
            $small = imagescale($out, max(1, (int) round($nw * $t)), max(1, (int) round($nh * $t)));
            Storage::disk('public')->put(substr($path, 0, -4).'.s.jpg', $this->jpeg($small, 78));
        }
        return $path;
    }

    /** Прогресивний JPEG: на повільному звʼязку фото проявляється одразу, а не рядок за рядком */
    private function jpeg(\GdImage $img, int $quality): string
    {
        imageinterlace($img, true);
        ob_start();
        imagejpeg($img, null, $quality);
        return (string) ob_get_clean();
    }

    private function cleanVideo(UploadedFile $file, string $dir): string
    {
        $tmp = sys_get_temp_dir().'/'.bin2hex(random_bytes(8)).'.mp4';
        try {
            $r = Process::timeout(120)->run([
                'ffmpeg', '-y', '-i', $file->getRealPath(),
                '-map_metadata', '-1', '-map', '0:v:0', '-map', '0:a?', '-c', 'copy',
                '-movflags', '+faststart', $tmp,
            ]);
            if (! $r->successful() || ! is_file($tmp) || filesize($tmp) === 0) {
                Log::warning('ffmpeg sanitize failed', ['err' => mb_substr($r->errorOutput() ?: $r->output(), -300)]);
                abort(422, 'Не вдалося очистити відео від метаданих — файл не збережено');
            }
            $path = "$dir/".bin2hex(random_bytes(12)).'.mp4';
            Storage::disk('public')->put($path, fopen($tmp, 'r'));
            return $path;
        } finally {
            @unlink($tmp);
        }
    }
}
