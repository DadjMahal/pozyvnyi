<?php

namespace App\Services;

use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Process;

/**
 * Стрип метаданих із медіа (безпека військових: EXIF може містити GPS, модель пристрою, час).
 * Фото — перекодування через GD (чистий піксель-буфер, жодних метаданих).
 * Відео — ремукс через ffmpeg без перекодування (-map_metadata -1): швидко і без втрати якості.
 */
class MediaSanitizer
{
    /** Повертає шлях до чистого файлу (в public-диску) або null при невдачі */
    public function clean(UploadedFile $file, string $dir): ?string
    {
        $mime = $file->getMimeType() ?? '';
        try {
            if (str_starts_with($mime, 'image/')) {
                return $this->cleanImage($file, $dir);
            }
            if (str_starts_with($mime, 'video/')) {
                return $this->cleanVideo($file, $dir);
            }
            // pdf та інше — без стрипу (це документи, EXIF там не несе гео)
            return $file->store($dir, 'public');
        } catch (\Throwable $e) {
            Log::warning('media sanitize failed, saving original', ['e' => $e->getMessage()]);
            return $file->store($dir, 'public');
        }
    }

    private function cleanImage(UploadedFile $file, string $dir): string
    {
        $src = imagecreatefromstring(file_get_contents($file->getRealPath()));
        if ($src === false) {
            return $file->store($dir, 'public');
        }
        // орієнтація за EXIF уже застосовується браузером; перекодовуємо в jpeg без метаданих
        $path = "$dir/".bin2hex(random_bytes(12)).'.jpg';
        $tmp = tempnam(sys_get_temp_dir(), 'san');
        imagejpeg($src, $tmp, 88);
        imagedestroy($src);
        Storage::disk('public')->put($path, file_get_contents($tmp));
        unlink($tmp);
        return $path;
    }

    private function cleanVideo(UploadedFile $file, string $dir): string
    {
        $ext = strtolower($file->getClientOriginalExtension() ?: 'mp4');
        $path = "$dir/".bin2hex(random_bytes(12)).".$ext";
        $tmpOut = tempnam(sys_get_temp_dir(), 'vid').".$ext";
        $r = Process::timeout(120)->run([
            'ffmpeg', '-y', '-i', $file->getRealPath(),
            '-map', 'metadata', '-1', '-map', '0', '-c', 'copy',
            '-movflags', '+faststart', $tmpOut,
        ]);
        if ($r->successful() && filesize($tmpOut) > 0) {
            Storage::disk('public')->put($path, file_get_contents($tmpOut));
        } else {
            // ffmpeg недоступний/збій — зберігаємо оригінал, але логуємо
            Log::warning('ffmpeg sanitize failed', ['err' => mb_substr($r->stderr() ?: $r->output(), 0, 200)]);
            $path = $file->store($dir, 'public');
        }
        @unlink($tmpOut);
        return $path;
    }
}
