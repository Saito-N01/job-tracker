<?php

namespace App\Services;

use App\Exceptions\DemoQuotaException;
use App\Models\Application;
use App\Models\Schedule;
use App\Models\User;
use Closure;
use Illuminate\Support\Facades\DB;

/** 誰でも使えるデモで、1人が保存できる量を抑える。普通の利用者には上限がない。 */
class DemoQuota
{
    private const MAX_APPLICATIONS = 100;

    private const MAX_SCHEDULES = 200;

    /** @param  Closure(): Application  $create */
    public function application(User $user, Closure $create): Application
    {
        return $this->within($user, $create, fn () => $user->applications()->count(), self::MAX_APPLICATIONS, '応募先');
    }

    /** @param  Closure(): Schedule  $create */
    public function schedule(User $user, Closure $create): Schedule
    {
        return $this->within($user, $create, fn () => $user->schedules()->count(), self::MAX_SCHEDULES, '予定');
    }

    /**
     * @template T
     *
     * @param  Closure(): T  $create
     * @param  Closure(): int  $count
     * @return T
     */
    private function within(User $user, Closure $create, Closure $count, int $max, string $label): mixed
    {
        if ($user->demo_expires_at === null) {
            return $create();
        }

        return DB::transaction(function () use ($user, $create, $count, $max, $label) {
            // 同時に送られても上限を超えないよう、同じ利用者の登録を1件ずつにする。
            User::lockForUpdate()->findOrFail($user->id);

            if ($count() >= $max) {
                throw new DemoQuotaException("デモで登録できる{$label}は{$max}件までです。");
            }

            return $create();
        });
    }
}
