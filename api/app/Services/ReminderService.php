<?php

namespace App\Services;

use App\Enums\ReminderKind;
use App\Enums\Status;
use App\Models\Reminder;
use App\Models\Schedule;
use App\Models\User;
use App\Support\JapanDate;
use Carbon\CarbonImmutable;
use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Facades\DB;
use RuntimeException;
use Throwable;

class ReminderService
{
    /**
     * 3日後と当日の予定の通知を作り、新しく作った件数を返す。何度実行しても、同じ通知は増えない。
     *
     * @throws RuntimeException 1件でも作れなかったとき。残りを作り終えてから投げる。
     */
    public function generate(CarbonImmutable $now): int
    {
        $created = 0;
        $failed = 0;

        foreach (ReminderKind::cases() as $kind) {
            $targets = Schedule::query()
                ->whereNull('done_at')
                ->where('scheduled_at', '>=', JapanDate::startOfDay($kind->daysBefore(), $now))
                ->where('scheduled_at', '<', JapanDate::startOfDay($kind->daysBefore() + 1, $now));

            $schedules = $targets->clone()
                ->with('application')
                ->whereHas('application', fn (Builder $query) => $query->whereNot('status', Status::Closed))
                ->lazyById();

            foreach ($schedules as $schedule) {
                // 1件の失敗で、ほかの利用者の通知まで止めない。原因はログに残す。
                try {
                    $created += $this->createFor($schedule, $kind, $targets) ? 1 : 0;
                } catch (Throwable $e) {
                    report($e);
                    $failed++;
                }
            }
        }

        if ($failed > 0) {
            throw new RuntimeException("通知を{$created}件作り、{$failed}件は失敗しました。");
        }

        return $created;
    }

    /**
     * 予定の日時が変わったとき、作成済みの通知を新しい日時に合わせる。
     */
    public function reschedule(Schedule $schedule, CarbonInterface $previous): void
    {
        // 日が変われば、通知する日も変わる。既読も含めて消し、毎朝の処理に任せる。
        if (! JapanDate::isSameDay($schedule->scheduled_at, $previous)) {
            $schedule->reminders()->delete();

            return;
        }

        // 同じ日なら、今日の分の処理は終わっていて作り直されないため、消さずに直す。
        $schedule->reminders()->update(['target_at' => $schedule->scheduled_at]);

        // 時刻の変更に気づけるよう未読に戻す。両方の種類があれば、新しいほうだけにする。
        if ($schedule->done_at === null && $schedule->application->status !== Status::Closed) {
            $schedule->reminders()->latest('id')->first()?->update(['read_at' => null]);
        }
    }

    /** @param  Builder<Schedule>  $targets  通知する予定の条件 */
    private function createFor(Schedule $schedule, ReminderKind $kind, Builder $targets): bool
    {
        return DB::transaction(function () use ($schedule, $kind, $targets) {
            // デモ利用者の削除と互いに待ち合わないよう、同じ順番(利用者、予定)でロックする。
            User::sharedLock()->find($schedule->application->user_id);

            // 読んだ後に日時の変更、完了、削除があったかもしれないため、行をロックして確かめ直す。
            $locked = $targets->clone()->lockForUpdate()->find($schedule->id);

            if ($locked === null) {
                return false;
            }

            // 「調べてから作る」と同時実行ですり抜けるため、先に作り、重複は一意制約で防ぐ。
            return Reminder::createOrFirst([
                'schedule_id' => $locked->id,
                'kind' => $kind,
                'target_at' => $locked->scheduled_at,
            ], [
                'user_id' => $schedule->application->user_id,
            ])->wasRecentlyCreated;
        });
    }
}
