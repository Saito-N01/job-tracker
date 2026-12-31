<?php

namespace App\Console\Commands;

use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

/**
 * 回数制限の記録は、キャッシュとしてDBに残る。
 * Laravel が期限切れを消すのは同じキーをもう一度読んだときだけなので、読まれない記録はここで消す。
 */
#[Signature('cache:purge-expired')]
#[Description('期限の切れたキャッシュをDBから消す')]
class PurgeExpiredCache extends Command
{
    public function handle(): int
    {
        // Laravel も、期限ちょうどから期限切れとして扱う。
        $count = DB::table('cache')->where('expiration', '<=', now()->getTimestamp())->delete();

        $this->info("期限の切れたキャッシュを{$count}件消しました。");

        return self::SUCCESS;
    }
}
