<?php

use App\Enums\ClosedReason;
use App\Enums\Status;
use App\Models\Application;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->user = User::factory()->create();
    $this->actingAs($this->user);
});

function applicationIn(Status $status): Application
{
    $reason = $status === Status::Closed ? ClosedReason::Withdrawn : null;

    return Application::factory()->for(test()->user)->status($status, $reason)->create();
}

/** 画面が持っている「最新の有効な履歴のID」。 */
function latestHistoryId(Application $application): int
{
    return $application->activeHistories()->get()->last()->id;
}

function move(Application $application, array $input, ?int $expected = null)
{
    return test()->postJson("/api/applications/{$application->id}/transitions", [
        'expected_history_id' => $expected ?? latestHistoryId($application),
        ...$input,
    ]);
}

function undo(Application $application, ?int $expected = null)
{
    return test()->postJson("/api/applications/{$application->id}/undo", [
        'expected_history_id' => $expected ?? latestHistoryId($application),
    ]);
}

// 設計書7節の表。
const TARGETS = [
    'considering' => ['screening', 'interviewing', 'offered', 'closed'],
    'screening' => ['interviewing', 'offered', 'closed'],
    'interviewing' => ['offered', 'closed'],
    'offered' => ['closed'],
    'closed' => [],
];

const REASONS = [
    'considering' => ['withdrawn'],
    'screening' => ['rejected', 'withdrawn'],
    'interviewing' => ['rejected', 'withdrawn'],
    'offered' => ['declined'],
    'closed' => [],
];

describe('状態の変更', function () {
    it('表にある変更だけができる', function (Status $from, Status $to) {
        $application = applicationIn($from);
        $count = $application->histories()->count();
        $reason = $to === Status::Closed ? (REASONS[$from->value][0] ?? 'withdrawn') : null;

        $response = move($application, ['to' => $to->value, 'closed_reason' => $reason]);

        if (in_array($to->value, TARGETS[$from->value], true)) {
            $response->assertOk()
                ->assertJsonPath('data.status', $to->value)
                ->assertJsonPath('data.closed_reason', $reason)
                ->assertJsonCount($count + 1, 'data.histories')
                ->assertJsonPath("data.histories.{$count}.from_status", $from->value)
                ->assertJsonPath("data.histories.{$count}.to_status", $to->value)
                ->assertJsonPath("data.histories.{$count}.closed_reason", $reason);
            expect($response->json('data.latest_history_id'))->toBe($response->json("data.histories.{$count}.id"))
                ->and($application->fresh()->status)->toBe($to);
        } else {
            $response->assertUnprocessable();
            expect($application->fresh()->status)->toBe($from)
                ->and($application->histories()->count())->toBe($count);
        }
    })->with(Status::cases())->with(Status::cases());

    it('終了理由は、今の状態で選べるものだけにする', function (Status $from, ClosedReason $reason) {
        $application = applicationIn($from);
        $response = move($application, ['to' => 'closed', 'closed_reason' => $reason->value]);

        in_array($reason->value, REASONS[$from->value], true)
            ? $response->assertOk()->assertJsonPath('data.closed_reason', $reason->value)
            : $response->assertUnprocessable();
    })->with(Status::cases())->with(ClosedReason::cases());

    it('理由のない終了と、終了以外への理由を断る', function (array $input) {
        $application = applicationIn(Status::Screening);

        move($application, $input)->assertUnprocessable();

        expect($application->fresh()->status)->toBe(Status::Screening)
            ->and($application->histories()->count())->toBe(1);
    })->with([
        '理由のない終了' => [['to' => 'closed']],
        '終了以外への理由' => [['to' => 'offered', 'closed_reason' => 'rejected']],
    ]);

    it('入力が足りないか正しくなければ断る', function () {
        $application = applicationIn(Status::Screening);

        $this->postJson("/api/applications/{$application->id}/transitions")
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['to', 'expected_history_id']);
        move($application, ['to' => 'unknown', 'closed_reason' => 'unknown'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['to', 'closed_reason']);
    });
});

describe('取り消し', function () {
    it('登録の直後まで、1件ずつ続けて戻せる', function () {
        $application = applicationIn(Status::Considering);
        foreach ([['to' => 'interviewing'], ['to' => 'offered'], ['to' => 'closed', 'closed_reason' => 'declined']] as $input) {
            move($application, $input)->assertOk();
        }

        foreach (['offered', 'interviewing', 'considering'] as $index => $status) {
            $response = undo($application)->assertOk()
                ->assertJsonPath('data.status', $status)
                ->assertJsonPath('data.reached_status', $status)
                ->assertJsonPath('data.closed_reason', null)
                ->assertJsonCount(4, 'data.histories');

            expect($response->collect('data.histories')->whereNotNull('reverted_at'))->toHaveCount($index + 1);
        }

        undo($application)->assertUnprocessable();
        expect($application->fresh()->status)->toBe(Status::Considering)
            ->and($application->activeHistories()->count())->toBe(1);
    });

    it('取り消した後に、別の状態へ進める', function () {
        $application = applicationIn(Status::Screening);
        move($application, ['to' => 'closed', 'closed_reason' => 'rejected'])->assertOk();
        undo($application)->assertOk();

        move($application, ['to' => 'interviewing'])->assertOk()
            ->assertJsonPath('data.status', 'interviewing')
            ->assertJsonCount(3, 'data.histories');
    });

    it('履歴のIDがなければ断る', function () {
        $application = applicationIn(Status::Offered);

        $this->postJson("/api/applications/{$application->id}/undo")
            ->assertUnprocessable()
            ->assertJsonValidationErrors('expected_history_id');
    });
});

describe('古い画面からの操作', function () {
    it('同じ変更を2回送ると、2回目は409になる', function () {
        $application = applicationIn(Status::Considering);
        $expected = latestHistoryId($application);

        move($application, ['to' => 'screening'], $expected)->assertOk();
        // 今の状態からは選べない変更でも、先に「画面が古い」と伝える。
        move($application, ['to' => 'screening'], $expected)->assertConflict();
        move($application, ['to' => 'offered'], $expected)->assertConflict();

        expect($application->histories()->count())->toBe(2)
            ->and($application->fresh()->status)->toBe(Status::Screening);
    });

    it('同じ取り消しを2回送ると、2回目は409になる', function () {
        $application = applicationIn(Status::Screening);
        move($application, ['to' => 'interviewing'])->assertOk();
        move($application, ['to' => 'offered'])->assertOk();
        $expected = latestHistoryId($application);

        undo($application, $expected)->assertOk();
        undo($application, $expected)->assertConflict();

        expect($application->fresh()->status)->toBe(Status::Interviewing)
            ->and($application->histories()->whereNotNull('reverted_at')->count())->toBe(1);
    });

    it('他の応募の履歴のIDは使えない', function () {
        $application = applicationIn(Status::Screening);

        move($application, ['to' => 'offered'], latestHistoryId(applicationIn(Status::Screening)))->assertConflict();
    });

    it('履歴を読む前に、応募の行をロックする', function (string $action) {
        $application = applicationIn(Status::Offered);
        $expected = latestHistoryId($application);
        DB::enableQueryLog();

        $action === 'undo'
            ? undo($application, $expected)->assertOk()
            : move($application, ['to' => 'closed', 'closed_reason' => 'declined'], $expected)->assertOk();

        $queries = collect(DB::getQueryLog())->pluck('query');
        $lock = $queries->search(fn (string $sql) => str_contains($sql, '`applications`') && str_ends_with($sql, 'for update'));
        $read = $queries->search(fn (string $sql) => str_contains($sql, 'from `status_histories`'));
        expect($lock)->not->toBeFalse()->and($lock)->toBeLessThan($read);
    })->with(['transition', 'undo']);
});

it('他人の応募は404を返す', function (string $action) {
    $other = Application::factory()->create();

    $this->postJson("/api/applications/{$other->id}/{$action}", [
        'to' => 'offered',
        'expected_history_id' => latestHistoryId($other),
    ])->assertNotFound();

    expect($other->histories()->count())->toBe(1);
})->with(['transitions', 'undo']);

it('未ログインなら401を返す', function (string $action) {
    auth()->logout();

    $this->postJson("/api/applications/1/{$action}")->assertUnauthorized();
})->with(['transitions', 'undo']);
