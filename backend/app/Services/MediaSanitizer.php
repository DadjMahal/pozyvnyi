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
 */
class MediaSanitizer
{
    private const MAX_SIDE = 2560;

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

        ob_start();
        imagejpeg($out, null, 86);
        $path = "$dir/".bin2hex(random_bytes(12)).'.jpg';
        Storage::disk('public')->put($path, ob_get_clean());
        return $path;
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
