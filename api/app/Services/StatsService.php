<?php

namespace App\Services;

use App\Enums\ClosedReason;
use App\Enums\StageResult;
use App\Enums\Status;
use App\Models\Application;

class StatsService
{
    /** 現在の状態ではなく、取り消されていない履歴で到達した状態をもとに、1段階の結果を決める。 */
    public function judge(Application $application, Status $stage): StageResult
    {
        $reached = $application->activeHistories->pluck('to_status');

        if (! $reached->contains($stage)) {
            return StageResult::Excluded;
        }

        // 先の段階に進んでいれば、その後に不合格や辞退になっても、この段階は通過している。
        if ($reached->contains(fn (Status $status) => $status->stage() > $stage->stage())) {
            return StageResult::Passed;
        }

        if ($application->status !== Status::Closed) {
            return StageResult::Pending;
        }

        return $application->closed_reason === ClosedReason::Rejected
            ? StageResult::Failed
            : StageResult::Excluded;
    }

    /**
     * 通過率は、通過と不通過だけを数えて求める。
     *
     * @param  iterable<StageResult>  $results
     * @return array{passed: int, failed: int, rate: int|null}
     */
    public function summarize(iterable $results): array
    {
        $results = collect($results);
        $passed = $results->filter(fn (StageResult $result) => $result === StageResult::Passed)->count();
        $failed = $results->filter(fn (StageResult $result) => $result === StageResult::Failed)->count();
        $total = $passed + $failed;

        return [
            'passed' => $passed,
            'failed' => $failed,
            'rate' => $total === 0 ? null : (int) round($passed / $total * 100),
        ];
    }
}
