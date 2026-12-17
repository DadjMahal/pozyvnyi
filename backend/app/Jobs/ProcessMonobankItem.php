<?php
namespace App\Jobs;

use App\Models\Jar;
use App\Services\Donations\DonationMatcher;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;

/** Обробка події з банки поза HTTP-запитом (monobank чекає відповідь не довше 5 с) */
class ProcessMonobankItem implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    public int $tries = 3;

    public function __construct(public int $jarId, public array $item, public string $source = 'webhook') {}

    public function handle(DonationMatcher $matcher): void
    {
        if ($jar = Jar::find($this->jarId)) {
            $matcher->ingest($jar, $this->item, $this->source);
        }
    }
}
