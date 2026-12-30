<?php

use App\Enums\ClosedReason;
use App\Enums\Status;
use App\Models\Application;
use App\Models\User;
use App\Services\StatusService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->user = User::factory()->create();
    $this->actingAs($this->user);
});

/**
 * 実際の登録と変更の処理で、応募を順に進める。終了は理由で書く。
 *
 * @param  list<Status|ClosedReason>  $steps
 */
function applicationThrough(array $steps, array $attributes = []): Application
{
    $service = app(StatusService::class);
    $application = $service->create(test()->user, [
        'company_name' => '青空システム', 'position' => 'エンジニア', ...$attributes,
    ], array_shift($steps));

    foreach ($steps as $step) {
        $reason = $step instanceof ClosedReason ? $step : null;
        $application = $service->transition(
            $application, $reason ? Status::Closed : $step, $reason, $application->activeHistories()->get()->last()->id,
        );
    }

    return $application;
}

function undoLatest(Application $application): Application
{
    return app(StatusService::class)->undo($application, $application->activeHistories()->get()->last()->id);
}

describe('応募先ごとの判定', function () {
    it('到達した状態で、書類と面接の結果を決める', function (array $steps, string $screening, string $interviewing) {
        applicationThrough($steps);

        $this->getJson('/api/stats')->assertOk()
            ->assertJsonPath('rows.0.screening', $screening)
            ->assertJsonPath('rows.0.interviewing', $interviewing);
    })->with([
        // 設計書10節の表
        '書類選考 → 不合格' => [[Status::Screening, ClosedReason::Rejected], 'failed', 'excluded'],
        '書類選考 → 面接 → 不合格' => [[Status::Screening, Status::Interviewing, ClosedReason::Rejected], 'passed', 'failed'],
        '書類選考 → 面接 → 内定' => [[Status::Screening, Status::Interviewing, Status::Offered], 'passed', 'passed'],
        '書類選考 → 面接 → 内定 → 内定辞退' => [[Status::Screening, Status::Interviewing, Status::Offered, ClosedReason::Declined], 'passed', 'passed'],
        '書類選考の結果待ち' => [[Status::Screening], 'pending', 'excluded'],
        '書類選考 → 辞退' => [[Status::Screening, ClosedReason::Withdrawn], 'excluded', 'excluded'],
        '書類選考 → 面接 → 辞退' => [[Status::Screening, Status::Interviewing, ClosedReason::Withdrawn], 'passed', 'excluded'],
        '書類選考 → 内定(面接なし)' => [[Status::Screening, Status::Offered], 'passed', 'excluded'],
        '検討中 → 面接(書類なし) → 内定' => [[Status::Considering, Status::Interviewing, Status::Offered], 'excluded', 'passed'],
        // 表にない経過
        '検討中' => [[Status::Considering], 'excluded', 'excluded'],
        '検討中 → 応募見送り' => [[Status::Considering, ClosedReason::Withdrawn], 'excluded', 'excluded'],
        '書類選考 → 面接の結果待ち' => [[Status::Screening, Status::Interviewing], 'passed', 'pending'],
        '書類選考 → 内定(面接なし) → 内定辞退' => [[Status::Screening, Status::Offered, ClosedReason::Declined], 'passed', 'excluded'],
    ]);

    it('取り消した変更は数えない', function (array $steps, string $screening, string $interviewing) {
        undoLatest(applicationThrough($steps));

        $this->getJson('/api/stats')
            ->assertJsonPath('rows.0.screening', $screening)
            ->assertJsonPath('rows.0.interviewing', $interviewing);
    })->with([
        '面接へ進めたのを取り消す' => [[Status::Screening, Status::Interviewing], 'pending', 'excluded'],
        '不合格を取り消す' => [[Status::Screening, ClosedReason::Rejected], 'pending', 'excluded'],
        '内定を取り消す' => [[Status::Screening, Status::Interviewing, Status::Offered], 'passed', 'pending'],
    ]);
});

describe('通過率', function () {
    it('通過と不通過だけを数え、百分率を四捨五入する', function () {
        // 書類: 通過2、不通過1、ほかは対象外か結果待ち。面接: 通過1、不通過1。
        applicationThrough([Status::Screening, Status::Interviewing, Status::Offered]);
        applicationThrough([Status::Screening, Status::Interviewing, ClosedReason::Rejected]);
        applicationThrough([Status::Screening, ClosedReason::Rejected]);
        applicationThrough([Status::Screening, ClosedReason::Withdrawn]);
        applicationThrough([Status::Screening]);
        applicationThrough([Status::Considering]);

        $this->getJson('/api/stats')->assertOk()
            ->assertJsonPath('screening', ['passed' => 2, 'failed' => 1, 'rate' => 67])
            ->assertJsonPath('interviewing', ['passed' => 1, 'failed' => 1, 'rate' => 50])
            ->assertJsonCount(6, 'rows');
    });

    it('全員不通過なら0、対象がなければ null を返す', function () {
        applicationThrough([Status::Screening, ClosedReason::Rejected]);

        $this->getJson('/api/stats')
            ->assertJsonPath('screening', ['passed' => 0, 'failed' => 1, 'rate' => 0])
            ->assertJsonPath('interviewing', ['passed' => 0, 'failed' => 0, 'rate' => null]);
    });

    it('応募がなければ、空の内訳を返す', function () {
        $empty = ['passed' => 0, 'failed' => 0, 'rate' => null];

        $this->getJson('/api/stats')->assertOk()
            ->assertExactJson(['screening' => $empty, 'interviewing' => $empty, 'rows' => []]);
    });
});

describe('内訳', function () {
    it('画面に必要な項目だけを、更新の新しい順に返す', function () {
        $this->travelTo('2027-01-05 00:00:00');
        $old = applicationThrough([Status::Screening], ['company_name' => '古い会社', 'memo' => '秘密のメモ']);
        $this->travelTo('2027-01-06 00:00:00');
        $new = applicationThrough([Status::Screening, ClosedReason::Rejected], ['company_name' => '新しい会社']);

        $this->getJson('/api/stats')->assertJsonPath('rows', [
            [
                'id' => $new->id, 'company_name' => '新しい会社', 'status' => 'closed', 'closed_reason' => 'rejected',
                'reached_status' => 'screening', 'screening' => 'failed', 'interviewing' => 'excluded',
            ],
            [
                'id' => $old->id, 'company_name' => '古い会社', 'status' => 'screening', 'closed_reason' => null,
                'reached_status' => 'screening', 'screening' => 'pending', 'interviewing' => 'excluded',
            ],
        ]);
    });

    it('他人の応募は、件数にも内訳にも入れない', function () {
        Application::factory()->status(Status::Offered)->create();

        $this->getJson('/api/stats')->assertJsonPath('screening.passed', 0)->assertJsonPath('rows', []);
    });

    it('応募が増えてもSQLの回数は変わらない', function () {
        $count = function () {
            DB::flushQueryLog();
            DB::enableQueryLog();
            $this->getJson('/api/stats')->assertOk();

            return count(DB::getQueryLog());
        };

        applicationThrough([Status::Screening]);
        $one = $count();
        applicationThrough([Status::Screening, Status::Interviewing]);
        applicationThrough([Status::Screening, ClosedReason::Rejected]);

        expect($count())->toBe($one);
    });
});

it('未ログインなら401を返す', function () {
    auth()->logout();

    $this->getJson('/api/stats')->assertUnauthorized();
});
