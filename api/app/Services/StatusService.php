<?php

namespace App\Services;

use App\Enums\ClosedReason;
use App\Enums\Status;
use App\Exceptions\InvalidTransitionException;
use App\Exceptions\StaleStateException;
use App\Models\Application;
use App\Models\User;
use Closure;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Support\Facades\DB;

class StatusService
{
    /**
     * 応募先と登録の履歴を作る。どちらかに失敗したら両方とも残さない。
     *
     * @param  array<string, mixed>  $attributes
     */
    public function create(User $user, array $attributes, Status $initial): Application
    {
        return DB::transaction(function () use ($user, $attributes, $initial) {
            $application = $user->applications()->make($attributes);
            $application->status = $initial;
            $application->save();

            $application->histories()->create([
                'to_status' => $initial,
                'changed_at' => now(),
            ]);

            return $application;
        });
    }

    public function transition(Application $application, Status $to, ?ClosedReason $reason, int $expectedHistoryId): Application
    {
        return $this->change($application, $expectedHistoryId, function (Application $application) use ($to, $reason) {
            $from = $application->status;
            $this->ensureAllowed($from, $to, $reason);

            $application->histories()->create([
                'from_status' => $from,
                'to_status' => $to,
                'closed_reason' => $reason,
                'changed_at' => now(),
            ]);

            $application->status = $to;
            $application->closed_reason = $reason;
        });
    }

    /** 最新の有効な履歴を1件取り消し、その前の状態に戻す。履歴は消さずに残す。 */
    public function undo(Application $application, int $expectedHistoryId): Application
    {
        return $this->change($application, $expectedHistoryId, function (Application $application, Collection $histories) {
            $latest = $histories->pop();
            $previous = $histories->last();

            if ($previous === null) {
                throw new InvalidTransitionException('登録した直後の状態のため、取り消せません。');
            }

            $latest->update(['reverted_at' => now()]);

            $application->status = $previous->to_status;
            $application->closed_reason = $previous->closed_reason;
        });
    }

    /**
     * 応募の行をロックし、画面が古くないことを確かめてから状態を変える。
     *
     * @param  Closure(Application, Collection): void  $callback
     */
    private function change(Application $application, int $expectedHistoryId, Closure $callback): Application
    {
        return DB::transaction(function () use ($application, $expectedHistoryId, $callback) {
            // 同時に届いた操作はここで待つ。確認してから保存するまでに、別の変更が割り込まない。
            $locked = Application::lockForUpdate()->findOrFail($application->id);
            $histories = $locked->activeHistories()->get();

            if ($histories->last()->id !== $expectedHistoryId) {
                throw new StaleStateException;
            }

            $callback($locked, $histories);
            $locked->save();

            return $locked;
        });
    }

    private function ensureAllowed(Status $from, Status $to, ?ClosedReason $reason): void
    {
        if (! in_array($to, StatusRules::targets($from), true)) {
            throw new InvalidTransitionException('今の状態からは、この状態に変更できません。');
        }

        if ($to !== Status::Closed && $reason !== null) {
            throw new InvalidTransitionException('終了理由は、終了にするときだけ選べます。');
        }

        if ($to === Status::Closed && ! in_array($reason, StatusRules::reasons($from), true)) {
            throw new InvalidTransitionException('今の状態で選べる終了理由を選んでください。');
        }
    }
}
