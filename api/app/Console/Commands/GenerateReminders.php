<?php

namespace App\Console\Commands;

use App\Services\ReminderService;
use Carbon\CarbonImmutable;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;

#[Signature('reminders:generate')]
#[Description('3日後と当日の予定の通知を作る（何度実行しても増えない）')]
class GenerateReminders extends Command
{
    public function handle(ReminderService $service): int
    {
        $count = $service->generate(CarbonImmutable::now());
        $this->info("通知を{$count}件作りました。");

        return self::SUCCESS;
    }
}
