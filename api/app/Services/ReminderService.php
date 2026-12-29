<?php

namespace App\Services;

use App\Enums\ReminderKind;
use App\Enums\Status;
use App\Models\Reminder;
use App\Models\Schedule;
use App\Support\JapanDate;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Facades\DB;

class ReminderService
{
    /**
     * 3日後と当日の予定の通知を作り、新しく作った件数を返す。何度実行しても、同じ通知は増えない。
     */
    public function generate(CarbonImmutable $now): int
    {
        $created = 0;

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
                $created += $this->createFor($schedule, $kind, $targets) ? 1 : 0;
            }
        }

        return $created;
    }

    /** @param  Builder<Schedule>  $targets  通知する予定の条件 */
    private function createFor(Schedule $schedule, ReminderKind $kind, Builder $targets): bool
    {
        return DB::transaction(function () use ($schedule, $kind, $targets) {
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
