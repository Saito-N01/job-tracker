<?php

namespace App\Console\Commands;

use App\Services\DemoService;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;

#[Signature('demo:purge')]
#[Description('期限が来たデモ利用者を、関連データと一緒に消す')]
class PurgeDemoUsers extends Command
{
    public function handle(DemoService $service): int
    {
        $this->info("デモ利用者を{$service->purge()}人消しました。");

        return self::SUCCESS;
    }
}
