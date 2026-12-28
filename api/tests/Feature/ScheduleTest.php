<?php

use App\Models\Application;
use App\Models\Schedule;
use App\Models\User;
use Illuminate\Database\QueryException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->user = User::factory()->create();
    $this->actingAs($this->user);
    $this->application = Application::factory()->for($this->user)->create();
});

function scheduleInput(array $overrides = []): array
{
    return [
        'type' => 'interview',
        'title' => '一次面接',
        'scheduled_at' => '2027-01-08T00:30:00+09:00',
        ...$overrides,
    ];
}

describe('追加', function () {
    it('予定を追加し、日時をUTCで保存する', function (string $scheduledAt) {
        $response = $this->postJson("/api/applications/{$this->application->id}/schedules", scheduleInput(['scheduled_at' => $scheduledAt]))
            ->assertCreated();

        $schedule = $this->application->schedules()->sole();
        $response->assertExactJson(['data' => [
            'id' => $schedule->id,
            'application_id' => $this->application->id,
            'type' => 'interview',
            'title' => '一次面接',
            'scheduled_at' => '2027-01-07T15:30:00.000000Z',
            'done_at' => null,
            'review_memo' => null,
        ]]);
        $this->assertDatabaseHas('schedules', ['scheduled_at' => '2027-01-07 15:30:00']);
    })->with([
        '日本時間' => ['2027-01-08T00:30:00+09:00'],
        'UTC' => ['2027-01-07T15:30:00Z'],
        'JavaScriptのtoISOString' => ['2027-01-07T15:30:00.000Z'],
        '秒なし' => ['2027-01-08T00:30+09:00'],
    ]);

    it('種類、予定名、日時がなければ断る', function () {
        $this->postJson("/api/applications/{$this->application->id}/schedules")
            ->assertUnprocessable()
            ->assertJsonValidationErrors(['type', 'title', 'scheduled_at']);
    });

    it('正しくない値を断る', function (string $field, mixed $value) {
        $this->postJson("/api/applications/{$this->application->id}/schedules", scheduleInput([$field => $value]))
            ->assertUnprocessable()
            ->assertJsonValidationErrors($field);

        expect(Schedule::count())->toBe(0);
    })->with([
        '決めた値以外の種類' => ['type', 'party'],
        '101文字の予定名' => ['title', str_repeat('あ', 101)],
        '5001文字の振り返り' => ['review_memo', str_repeat('あ', 5001)],
        '時差の指定がない日時' => ['scheduled_at', '2027-01-08T00:30:00'],
        '日付だけ' => ['scheduled_at', '2027-01-08'],
        '言葉の日時' => ['scheduled_at', 'tomorrow'],
        '存在しない日付' => ['scheduled_at', '2027-02-30T10:00:00+09:00'],
        '存在しない時刻' => ['scheduled_at', '2027-01-08T25:00:00+09:00'],
        'DBに入らない未来' => ['scheduled_at', '2038-02-01T00:00:00Z'],
        'DBに入らない過去' => ['scheduled_at', '1960-01-01T00:00:00Z'],
        '配列の日時' => ['scheduled_at', ['2027-01-08T00:30:00Z']],
    ]);

    it('追加するときの完了の指定は無視する', function (mixed $done) {
        $this->postJson("/api/applications/{$this->application->id}/schedules", scheduleInput(['done' => $done, 'done_at' => '2027-01-01']))
            ->assertCreated()
            ->assertJsonPath('data.done_at', null);
    })->with([true, 'yes']);

    it('文字数の上限まで保存できる', function () {
        $this->postJson("/api/applications/{$this->application->id}/schedules", scheduleInput([
            'title' => str_repeat('あ', 100),
            'review_memo' => str_repeat('あ', 5000),
        ]))->assertCreated();
    });
});

describe('編集', function () {
    beforeEach(function () {
        $this->schedule = Schedule::factory()->for($this->application)->create([
            'title' => '一次面接',
            'scheduled_at' => '2027-01-08 01:00:00',
        ]);
    });

    it('送った項目だけを変える', function () {
        $this->patchJson("/api/schedules/{$this->schedule->id}", ['review_memo' => '緊張した'])
            ->assertOk()
            ->assertJsonPath('data.review_memo', '緊張した')
            ->assertJsonPath('data.title', '一次面接')
            ->assertJsonPath('data.scheduled_at', '2027-01-08T01:00:00.000000Z');

        $this->patchJson("/api/schedules/{$this->schedule->id}", ['scheduled_at' => '2027-01-09T00:30:00+09:00'])
            ->assertOk()
            ->assertJsonPath('data.scheduled_at', '2027-01-08T15:30:00.000000Z')
            ->assertJsonPath('data.review_memo', '緊張した');
    });

    it('完了にして、未完了に戻せる', function () {
        $this->travelTo('2027-01-08 02:00:00');
        $this->patchJson("/api/schedules/{$this->schedule->id}", ['done' => true])
            ->assertOk()
            ->assertJsonPath('data.done_at', '2027-01-08T02:00:00.000000Z');

        // もう一度完了にしても、完了後に編集しても、最初に完了した日時は変わらない。
        $this->travelTo('2027-01-09 02:00:00');
        $this->patchJson("/api/schedules/{$this->schedule->id}", ['done' => true, 'title' => '面接'])
            ->assertJsonPath('data.title', '面接')
            ->assertJsonPath('data.done_at', '2027-01-08T02:00:00.000000Z');

        $this->patchJson("/api/schedules/{$this->schedule->id}", ['done' => false])
            ->assertOk()
            ->assertJsonPath('data.done_at', null);
    });

    it('別の応募へは移せず、完了日時も直接は決められない', function () {
        $other = Application::factory()->for($this->user)->create();

        $this->patchJson("/api/schedules/{$this->schedule->id}", ['application_id' => $other->id, 'done_at' => '2000-01-01'])
            ->assertOk()
            ->assertJsonPath('data.application_id', $this->application->id)
            ->assertJsonPath('data.done_at', null);
    });

    it('必須の項目を空にはできない', function (string $field) {
        $this->patchJson("/api/schedules/{$this->schedule->id}", [$field => null])
            ->assertUnprocessable()
            ->assertJsonValidationErrors($field);
    })->with(['type', 'title', 'scheduled_at', 'done']);

    it('削除できる', function () {
        $this->deleteJson("/api/schedules/{$this->schedule->id}")->assertNoContent();

        expect(Schedule::count())->toBe(0);
    });
});

it('応募を削除すると予定も消える', function () {
    Schedule::factory()->for($this->application)->create();

    $this->deleteJson("/api/applications/{$this->application->id}")->assertNoContent();

    expect(Schedule::count())->toBe(0);
});

describe('権限', function () {
    it('他人の予定と応募は404を返す', function () {
        $other = Schedule::factory()->create(['title' => '他人の予定']);

        $this->patchJson("/api/schedules/{$other->id}", ['title' => ''])->assertNotFound();
        $this->deleteJson("/api/schedules/{$other->id}")->assertNotFound();
        $this->postJson("/api/applications/{$other->application_id}/schedules", scheduleInput())->assertNotFound();

        expect(Schedule::sole()->title)->toBe('他人の予定');
    });

    it('未ログインなら401を返す', function (string $method, string $path) {
        auth()->logout();

        $this->json($method, $path)->assertUnauthorized();
    })->with([
        ['POST', '/api/applications/1/schedules'],
        ['PATCH', '/api/schedules/1'],
        ['DELETE', '/api/schedules/1'],
        ['GET', '/api/home'],
    ]);
});

describe('応募先に付ける予定', function () {
    it('詳細では、すべての予定を日時の順に返す', function () {
        $later = Schedule::factory()->for($this->application)->create(['scheduled_at' => '2027-01-09 00:00:00']);
        $done = Schedule::factory()->for($this->application)->create(['scheduled_at' => '2027-01-08 00:00:00', 'done_at' => now()]);

        $this->getJson("/api/applications/{$this->application->id}")
            ->assertJsonPath('data.schedules.*.id', [$done->id, $later->id]);
        $this->getJson('/api/applications')->assertJsonMissingPath('data.0.schedules');
    });

    it('次の予定は、未完了で日本時間の今日以降の最も早いものになる', function () {
        // 日本時間では 1月6日 0:30。UTC ではまだ 1月5日。
        $this->travelTo('2027-01-05 15:30:00');
        $make = fn (string $at, bool $done = false) => Schedule::factory()->for($this->application)
            ->create(['scheduled_at' => $at, 'done_at' => $done ? now() : null]);

        $make('2027-01-05 14:59:59'); // 日本時間では昨日
        $make('2027-01-05 16:00:00', done: true);
        $this->getJson('/api/applications')->assertJsonPath('data.0.next_schedule', null);

        $make('2027-01-07 00:00:00');
        $next = $make('2027-01-05 15:00:00'); // 今日の 0:00。過ぎていても今日の予定として扱う
        $make('2027-01-05 15:00:00');

        $this->getJson('/api/applications')->assertJsonPath('data.0.next_schedule.id', $next->id);
        $this->getJson("/api/applications/{$this->application->id}")->assertJsonPath('data.next_schedule.id', $next->id);
    });

    it('終了した応募では次の予定を出さず、終了を取り消すとまた出す', function () {
        $schedule = Schedule::factory()->for($this->application)->create(['scheduled_at' => now()->addDay()]);
        $path = "/api/applications/{$this->application->id}";

        $closed = $this->postJson("{$path}/transitions", [
            'to' => 'closed',
            'closed_reason' => 'rejected',
            'expected_history_id' => $this->application->histories()->sole()->id,
        ])->assertOk()->assertJsonPath('data.next_schedule', null);
        $this->getJson('/api/applications')->assertJsonPath('data.0.next_schedule', null);
        // 予定そのものは消えない。
        $this->getJson($path)->assertJsonPath('data.schedules.*.id', [$schedule->id]);

        $this->postJson("{$path}/undo", ['expected_history_id' => $closed->json('data.latest_history_id')])
            ->assertOk()
            ->assertJsonPath('data.next_schedule.id', $schedule->id);
    });

    it('応募が増えても、次の予定を取るSQLの回数は変わらない', function () {
        $count = function () {
            DB::flushQueryLog();
            DB::enableQueryLog();
            $this->getJson('/api/applications')->assertOk();

            return count(DB::getQueryLog());
        };

        Schedule::factory()->for($this->application)->create(['scheduled_at' => now()->addDay()]);
        $one = $count();
        Application::factory()->for($this->user)->count(3)->create()
            ->each(fn (Application $application) => Schedule::factory()->for($application)->create(['scheduled_at' => now()->addDay()]));

        expect($count())->toBe($one);
    });
});

it('決めた値以外の種類は、DBの制約でも断る', function () {
    $schedule = Schedule::factory()->for($this->application)->create();

    expect(fn () => DB::table('schedules')->where('id', $schedule->id)->update(['type' => 'party']))
        ->toThrow(QueryException::class, 'Check constraint');
});
