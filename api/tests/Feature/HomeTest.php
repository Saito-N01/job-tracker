<?php

use App\Enums\ClosedReason;
use App\Enums\Status;
use App\Models\Application;
use App\Models\Schedule;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->user = User::factory()->create();
    $this->actingAs($this->user);
    $this->application = Application::factory()->for($this->user)->create(['company_name' => '青空システム']);
});

/** 日本時間で書いた日時をUTCにする。 */
function jst(string $time): CarbonImmutable
{
    return CarbonImmutable::parse($time, 'Asia/Tokyo')->utc();
}

function scheduleAt(string $time, array $attributes = []): Schedule
{
    return Schedule::factory()->for(test()->application)->create(['scheduled_at' => jst($time), ...$attributes]);
}

it('今日から7日分の予定を、日時の順に返す', function (string $now) {
    $this->travelTo(jst($now));
    scheduleAt('2027-01-04 23:59');
    $last = scheduleAt('2027-01-11 23:59');
    $first = scheduleAt('2027-01-05 00:00');
    scheduleAt('2027-01-12 00:00');
    scheduleAt('2027-01-12 00:30');

    $this->getJson('/api/home')->assertOk()->assertJsonPath('upcoming.*.id', [$first->id, $last->id]);
})->with([
    '夜' => ['2027-01-05 23:00'],
    'UTCではまだ前日の深夜' => ['2027-01-05 00:30'],
]);

it('予定に会社名と状態を付ける', function () {
    $schedule = scheduleAt('today 12:00', ['title' => '一次面接', 'type' => 'interview']);

    $this->getJson('/api/home')->assertJsonPath('upcoming', [[
        'id' => $schedule->id,
        'application_id' => $this->application->id,
        'type' => 'interview',
        'title' => '一次面接',
        'scheduled_at' => $schedule->scheduled_at->toJSON(),
        'done_at' => null,
        'review_memo' => null,
        'company_name' => '青空システム',
        'status' => 'screening',
    ]]);
});

it('完了した予定、終了した応募、他人の予定は出さない', function () {
    scheduleAt('today 12:00', ['done_at' => now()]);
    $closed = Application::factory()->for($this->user)->status(Status::Closed, ClosedReason::Rejected)->create();
    Schedule::factory()->for($closed)->create(['scheduled_at' => jst('today 12:00')]);
    Schedule::factory()->create(['scheduled_at' => jst('today 12:00')]);

    $this->getJson('/api/home')->assertOk()->assertJsonPath('upcoming', []);
});

it('自分の応募の件数を、0件の状態も含めて返す', function () {
    Application::factory()->for($this->user)->status(Status::Offered)->count(2)->create();
    Application::factory()->status(Status::Interviewing)->create();

    $this->getJson('/api/home')->assertJsonPath('counts', [
        'considering' => 0,
        'screening' => 1,
        'interviewing' => 0,
        'offered' => 2,
        'closed' => 0,
    ]);
});
