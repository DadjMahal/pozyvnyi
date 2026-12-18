<?php

namespace App\Services;

use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Process;
use Illuminate\Support\Facades\Storage;

/**
 * Стрип метаданих із медіа (безпека військових: EXIF може містити GPS, модель пристрою, час).
 * Фото — перекодування через GD: чистий піксель-буфер, орієнтація з EXIF застосовується до пікселів,
 * зменшення до MAX_SIDE і WebP (менше трафіку, швидше вантажиться).
 * Відео — ремукс через ffmpeg без перекодування (-map_metadata -1, +faststart для миттєвого старту).
 */
class MediaSanitizer
{
    private const MAX_SIDE = 2560;

    /** Повертає шлях до чистого файлу в public-диску */
    public function clean(UploadedFile $file, string $dir): string
    {
        $mime = $file->getMimeType() ?? '';
        try {
            if (str_starts_with($mime, 'image/')) return $this->cleanImage($file, $dir, $mime);
            if (str_starts_with($mime, 'video/')) return $this->cleanVideo($file, $dir);
            return $file->store($dir, 'public'); // pdf: гео не несе
        } catch (\Throwable $e) {
            // зберігаємо оригінал лише якщо це не фото (у фото EXIF небезпечний)
            Log::warning('media sanitize failed', ['e' => $e->getMessage(), 'mime' => $mime]);
            abort_if(str_starts_with($mime, 'image/'), 422, 'Не вдалося обробити зображення — спробуйте інший файл');
            return $file->store($dir, 'public');
        }
    }

    private function cleanImage(UploadedFile $file, string $dir, string $mime): string
    {
        $src = @imagecreatefromstring((string) file_get_contents($file->getRealPath()));
        abort_if($src === false, 422, 'Формат зображення не підтримується');

        // EXIF-орієнтація → у пікселі (інакше після стрипу метаданих фото з телефона «лягає на бік»)
        if ($mime === 'image/jpeg' && function_exists('exif_read_data')) {
            $o = (int) (@exif_read_data($file->getRealPath())['Orientation'] ?? 1);
            $src = match ($o) {
                3 => imagerotate($src, 180, 0),
                6 => imagerotate($src, -90, 0),
                8 => imagerotate($src, 90, 0),
                default => $src,
            };
        }

        // зменшуємо великі кадри
        $w = imagesx($src); $h = imagesy($src);
        if (max($w, $h) > self::MAX_SIDE) {
            $k = self::MAX_SIDE / max($w, $h);
            $scaled = imagescale($src, (int) round($w * $k), (int) round($h * $k), IMG_BICUBIC);
            if ($scaled) { imagedestroy($src); $src = $scaled; }
        }
        imagealphablending($src, false);
        imagesavealpha($src, true);

        $webp = function_exists('imagewebp');
        $path = "$dir/".bin2hex(random_bytes(12)).($webp ? '.webp' : '.jpg');
        ob_start();
        $webp ? imagewebp($src, null, 82) : imagejpeg($src, null, 86);
        $bytes = (string) ob_get_clean();
        imagedestroy($src);
        Storage::disk('public')->put($path, $bytes);
        return $path;
    }

    private function cleanVideo(UploadedFile $file, string $dir): string
    {
        $ext = strtolower($file->getClientOriginalExtension() ?: 'mp4');
        $path = "$dir/".bin2hex(random_bytes(12)).".$ext";
        $tmpOut = tempnam(sys_get_temp_dir(), 'vid').".$ext";
        $r = Process::timeout(180)->run([
            'ffmpeg', '-y', '-i', $file->getRealPath(),
            '-map_metadata', '-1', '-map', '0', '-c', 'copy',
            '-movflags', '+faststart', $tmpOut,
        ]);
        if ($r->successful() && is_file($tmpOut) && filesize($tmpOut) > 0) {
            Storage::disk('public')->putFileAs($dir, new \Illuminate\Http\File($tmpOut), basename($path));
        } else {
            Log::warning('ffmpeg sanitize failed', ['err' => mb_substr($r->errorOutput() ?: $r->output(), 0, 300)]);
            $path = $file->store($dir, 'public');
        }
        @unlink($tmpOut);
        return $path;
    }
}
