<?php

use App\Enums\ClosedReason;
use App\Enums\Status;
use App\Models\Application;
use App\Models\Reminder;
use App\Models\Schedule;
use App\Models\User;
use App\Services\ReminderService;
use Illuminate\Console\Scheduling\Schedule as Scheduler;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Exceptions;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->user = User::factory()->create();
    $this->actingAs($this->user);
    $this->application = Application::factory()->for($this->user)->create(['company_name' => '青空システム']);
});

function generateAt(string $time): int
{
    return app(ReminderService::class)->generate(jst($time));
}

function reminderSchedule(string $time, array $attributes = []): Schedule
{
    return Schedule::factory()->for(test()->application)->create(['scheduled_at' => jst($time), ...$attributes]);
}

describe('通知の作成', function () {
    it('日本時間の日付で、3日後と当日の予定だけを通知する', function (string $scheduledAt, ?string $kind) {
        $schedule = reminderSchedule($scheduledAt);

        expect(generateAt('2027-01-05 07:00'))->toBe($kind === null ? 0 : 1);

        if ($kind !== null) {
            $reminder = Reminder::sole();
            expect($reminder->kind->value)->toBe($kind)
                ->and($reminder->user_id)->toBe($this->user->id)
                ->and($reminder->schedule_id)->toBe($schedule->id)
                ->and($reminder->target_at->equalTo($schedule->scheduled_at))->toBeTrue()
                ->and($reminder->read_at)->toBeNull();
        }
    })->with([
        '昨日の終わり' => ['2027-01-04 23:59', null],
        '今日の始まり' => ['2027-01-05 00:00', 'today'],
        '7時より前の今日' => ['2027-01-05 00:30', 'today'],
        '今日の終わり' => ['2027-01-05 23:59', 'today'],
        '明日' => ['2027-01-06 00:00', null],
        '2日後の終わり' => ['2027-01-07 23:59', null],
        '3日後の始まり' => ['2027-01-08 00:00', 'three_days'],
        'UTCでは2日後になる3日後' => ['2027-01-08 00:30', 'three_days'],
        '3日後の終わり' => ['2027-01-08 23:59', 'three_days'],
        '4日後' => ['2027-01-09 00:00', null],
    ]);

    it('同じ日に何度実行しても増えず、既読も戻らない', function () {
        reminderSchedule('2027-01-08 10:00');
        expect(generateAt('2027-01-05 07:00'))->toBe(1);
        Reminder::sole()->update(['read_at' => now()]);

        expect(generateAt('2027-01-05 07:00'))->toBe(0)
            ->and(generateAt('2027-01-05 20:00'))->toBe(0)
            ->and(Reminder::sole()->read_at)->not->toBeNull();
    });

    it('同じ予定でも、3日前と当日の2回通知する', function () {
        reminderSchedule('2027-01-08 10:00');

        generateAt('2027-01-05 07:00');
        generateAt('2027-01-08 07:00');

        expect(Reminder::orderBy('id')->pluck('kind')->map->value->all())->toBe(['three_days', 'today']);
    });

    it('完了した予定と、終了した応募の予定は通知しない', function () {
        reminderSchedule('2027-01-05 10:00', ['done_at' => now()]);
        $closed = Application::factory()->for($this->user)->status(Status::Closed, ClosedReason::Rejected)->create();
        Schedule::factory()->for($closed)->create(['scheduled_at' => jst('2027-01-05 10:00')]);

        expect(generateAt('2027-01-05 07:00'))->toBe(0);
    });

    it('全員分を、それぞれの持ち主に作る', function () {
        reminderSchedule('2027-01-05 10:00');
        $other = Schedule::factory()->create(['scheduled_at' => jst('2027-01-05 10:00')]);

        expect(generateAt('2027-01-05 07:00'))->toBe(2)
            ->and(Reminder::where('schedule_id', $other->id)->sole()->user_id)->toBe($other->application->user_id);
    });

    it('同じ通知は、DBの制約でも重複できない', function () {
        reminderSchedule('2027-01-05 10:00');
        generateAt('2027-01-05 07:00');

        expect(fn () => Reminder::sole()->replicate()->save())->toThrow(UniqueConstraintViolationException::class);
    });
});

describe('作成の失敗', function () {
    it('1件失敗しても残りを作り、原因を記録して、失敗として終わる', function () {
        $first = reminderSchedule('2027-01-05 10:00');
        $second = reminderSchedule('2027-01-05 11:00');
        $later = reminderSchedule('2027-01-08 10:00');
        Exceptions::fake();
        Reminder::creating(fn (Reminder $reminder) => $reminder->schedule_id === $first->id
            ? throw new LogicException('わざと失敗')
            : null);

        expect(fn () => generateAt('2027-01-05 07:00'))->toThrow(RuntimeException::class, '2件作り、1件は失敗');

        expect(Reminder::pluck('schedule_id')->all())->toEqualCanonicalizing([$second->id, $later->id]);
        Exceptions::assertReported(fn (LogicException $e) => $e->getMessage() === 'わざと失敗');
    });
});

describe('作成中の割り込み', function () {
    // 予定を読んでから通知を作るまでの間に、別の操作が入った状態を作る。
    it('予定を読んだ後に変わっていたら、変わった後の内容に従う', function (?array $change, ?string $target) {
        $schedule = reminderSchedule('2027-01-08 10:00');
        $interrupted = false;
        Schedule::retrieved(function () use ($schedule, $change, &$interrupted) {
            if ($interrupted) {
                return;
            }
            $interrupted = true;
            $row = DB::table('schedules')->where('id', $schedule->id);
            $change === null ? $row->delete() : $row->update($change);
        });

        generateAt('2027-01-05 07:00');

        expect($interrupted)->toBeTrue()
            ->and(Reminder::all()->map(fn ($reminder) => $reminder->target_at->toDateTimeString())->all())
            ->toBe($target === null ? [] : [$target]);
    })->with([
        '別の日に変えた' => [['scheduled_at' => '2027-01-20 01:00:00'], null],
        '同じ日の別の時刻に変えた' => [['scheduled_at' => '2027-01-08 06:00:00'], '2027-01-08 06:00:00'],
        '完了した' => [['done_at' => '2027-01-04 22:00:00'], null],
        '削除した' => [null, null],
    ]);

    it('予定の行をロックしてから通知を作る', function () {
        reminderSchedule('2027-01-08 10:00');
        DB::enableQueryLog();

        generateAt('2027-01-05 07:00');

        $queries = collect(DB::getQueryLog())->pluck('query');
        $lock = $queries->search(fn (string $sql) => str_contains($sql, '`schedules`') && str_ends_with($sql, 'for update'));
        $insert = $queries->search(fn (string $sql) => str_starts_with($sql, 'insert into `reminders`'));
        expect($lock)->toBeInt()->and($insert)->toBeGreaterThan($lock);
    });

    it('デモ利用者の削除と待ち合わないよう、同じく利用者、予定の順にロックする', function () {
        reminderSchedule('2027-01-05 10:00');
        DB::enableQueryLog();

        expect(generateAt('2027-01-05 07:00'))->toBe(1);

        $locks = collect(DB::getQueryLog())->pluck('query')->filter(
            fn (string $sql) => str_ends_with($sql, 'for update') || str_ends_with($sql, 'for share') || str_ends_with($sql, 'lock in share mode'),
        )->values();
        expect($locks)->toHaveCount(2)
            ->and($locks[0])->toContain('from `users`')
            ->and($locks[1])->toContain('from `schedules`');
    });
});

describe('定期処理', function () {
    it('コマンドで作れる', function () {
        $this->travelTo(jst('2027-01-05 07:00'));
        reminderSchedule('2027-01-05 10:00');

        $this->artisan('reminders:generate')->expectsOutputToContain('1件')->assertSuccessful();

        expect(Reminder::count())->toBe(1);
    });

    it('毎日7:00(日本時間)に動く', function (string $time, bool $due) {
        Artisan::call('schedule:list');
        $event = collect(app(Scheduler::class)->events())
            ->sole(fn ($event) => str_contains($event->command, 'reminders:generate'));

        $this->travelTo(jst($time));
        expect($event->isDue(app()))->toBe($due);
    })->with([
        ['2027-01-05 07:00', true],
        ['2027-01-10 07:00', true],
        ['2027-01-05 07:01', false],
        ['2027-01-05 16:00', false], // UTCの7:00
    ]);
});

describe('予定の変更', function () {
    beforeEach(function () {
        $this->schedule = reminderSchedule('2027-01-08 10:00');
        generateAt('2027-01-05 07:00');
        Reminder::sole()->update(['read_at' => now()]);
    });

    // 日本時間で比べていることを確かめるため、UTCでは日付の関係が逆になる時刻も使う。
    it('別の日に変えると、既読も含めて通知を消し、新しい日時で通知し直せる', function (string $scheduledAt) {
        $this->patchJson("/api/schedules/{$this->schedule->id}", ['scheduled_at' => $scheduledAt])->assertOk();

        expect(Reminder::count())->toBe(0)
            ->and(generateAt('2027-01-06 07:00'))->toBe(1);
    })->with([
        '翌日の昼' => ['2027-01-09T10:00:00+09:00'],
        'UTCでは同じ日になる翌日' => ['2027-01-09T00:30:00+09:00'],
    ]);

    it('同じ日の別の時刻に変えると、通知を新しい時刻に直して未読に戻す', function (string $scheduledAt) {
        $this->patchJson("/api/schedules/{$this->schedule->id}", ['scheduled_at' => $scheduledAt])->assertOk();

        $reminder = Reminder::sole();
        expect($reminder->target_at->equalTo($scheduledAt))->toBeTrue()
            ->and($reminder->read_at)->toBeNull()
            ->and(generateAt('2027-01-05 20:00'))->toBe(0);
    })->with([
        '午後' => ['2027-01-08T15:00:00+09:00'],
        'UTCでは前日になる同じ日' => ['2027-01-08T00:30:00+09:00'],
    ]);

    it('3日前と当日の通知があれば、時刻は両方直し、未読に戻すのは新しいほうだけにする', function () {
        generateAt('2027-01-08 07:00');
        Reminder::query()->update(['read_at' => now()]);

        $this->patchJson("/api/schedules/{$this->schedule->id}", ['scheduled_at' => '2027-01-08T15:00:00+09:00'])->assertOk();

        $reminders = Reminder::orderBy('id')->get();
        expect($reminders->every(fn ($reminder) => $reminder->target_at->equalTo(jst('2027-01-08 15:00'))))->toBeTrue()
            ->and($reminders->map(fn ($reminder) => [$reminder->kind->value, $reminder->read_at === null])->all())
            ->toBe([['three_days', false], ['today', true]]);
    });

    it('通知の対象外の予定は、時刻を直しても未読に戻さない', function (string $case) {
        $case === 'done'
            ? $this->schedule->update(['done_at' => now()])
            : $this->application->forceFill(['status' => Status::Closed, 'closed_reason' => ClosedReason::Rejected])->save();

        $this->patchJson("/api/schedules/{$this->schedule->id}", ['scheduled_at' => '2027-01-08T15:00:00+09:00'])->assertOk();

        $reminder = Reminder::sole();
        expect($reminder->target_at->equalTo(jst('2027-01-08 15:00')))->toBeTrue()
            ->and($reminder->read_at)->not->toBeNull();
    })->with(['完了した予定' => 'done', '終了した応募の予定' => 'closed']);

    it('同時に別の日へ変えられていても、最新の日時と比べる', function () {
        // 予定を読んだ直後に、別の操作が翌日へ変えて、その日の通知ができた状態を作る。
        $interrupted = false;
        Schedule::retrieved(function () use (&$interrupted) {
            if (! $interrupted) {
                $interrupted = true;
                DB::table('schedules')->update(['scheduled_at' => jst('2027-01-09 10:00')]);
                DB::table('reminders')->update(['target_at' => jst('2027-01-09 10:00')]);
            }
        });

        $this->patchJson("/api/schedules/{$this->schedule->id}", ['scheduled_at' => '2027-01-08T15:00:00+09:00'])->assertOk();

        expect($interrupted)->toBeTrue()
            ->and($this->schedule->fresh()->scheduled_at->equalTo(jst('2027-01-08 15:00')))->toBeTrue()
            ->and(Reminder::count())->toBe(0);
    });

    it('日時が変わらなければ通知を残す', function (array $input) {
        $this->patchJson("/api/schedules/{$this->schedule->id}", $input)->assertOk();

        expect(Reminder::count())->toBe(1);
    })->with([
        '予定名だけ' => [['title' => '二次面接']],
        '完了' => [['done' => true]],
        '同じ日時を別の時差で送る' => [['scheduled_at' => '2027-01-08T01:00:00Z']],
    ]);

    it('予定を消すと通知も消える', function () {
        $this->deleteJson("/api/schedules/{$this->schedule->id}")->assertNoContent();

        expect(Reminder::count())->toBe(0);
    });
});

describe('一覧と既読', function () {
    it('自分の通知を、会社名と予定名を付けて返す', function () {
        $schedule = reminderSchedule('2027-01-08 10:00', ['title' => '一次面接']);
        Schedule::factory()->create(['scheduled_at' => jst('2027-01-08 10:00')]);
        generateAt('2027-01-05 07:00');

        $this->getJson('/api/reminders')->assertOk()->assertExactJson([
            'data' => [[
                'id' => Reminder::where('schedule_id', $schedule->id)->sole()->id,
                'kind' => 'three_days',
                'target_at' => '2027-01-08T01:00:00.000000Z',
                'application_id' => $this->application->id,
                'company_name' => '青空システム',
                'schedule_title' => '一次面接',
            ]],
            'unread_count' => 1,
        ]);
    });

    it('既読にすると一覧から消えて未読件数が減り、もう一度送っても日時は変わらない', function () {
        reminderSchedule('2027-01-05 10:00');
        reminderSchedule('2027-01-08 10:00');
        generateAt('2027-01-05 07:00');
        $reminder = Reminder::orderBy('id')->first();

        $this->travelTo(jst('2027-01-05 08:00'));
        $this->postJson("/api/reminders/{$reminder->id}/read")->assertNoContent();
        $this->getJson('/api/reminders')->assertJsonPath('unread_count', 1)
            ->assertJsonCount(1, 'data')->assertJsonMissing(['id' => $reminder->id]);

        $this->travelTo(jst('2027-01-05 09:00'));
        $this->postJson("/api/reminders/{$reminder->id}/read")->assertNoContent();
        expect($reminder->fresh()->read_at->equalTo(jst('2027-01-05 08:00')))->toBeTrue();
    });

    it('既読にした後に時刻を変えると、もう一度一覧に出る', function () {
        $schedule = reminderSchedule('2027-01-05 10:00');
        generateAt('2027-01-05 07:00');
        $this->postJson('/api/reminders/'.Reminder::sole()->id.'/read')->assertNoContent();
        $this->getJson('/api/reminders')->assertJsonCount(0, 'data');

        $this->patchJson("/api/schedules/{$schedule->id}", ['scheduled_at' => '2027-01-05T02:00:00Z'])->assertOk();

        $this->getJson('/api/reminders')->assertJsonPath('data.0.target_at', '2027-01-05T02:00:00.000000Z');
    });

    it('完了した予定と終了した応募先の通知は、一覧にも件数にも出さず、元に戻せばまた出す', function (string $case) {
        $schedule = reminderSchedule('2027-01-05 10:00');
        $other = Application::factory()->for($this->user)->create();
        $kept = Schedule::factory()->for($other)->create(['scheduled_at' => jst('2027-01-05 11:00')]);
        generateAt('2027-01-05 07:00');
        $target = $case === '完了' ? $schedule : $this->application;
        $shown = fn () => $this->getJson('/api/reminders')->json();

        $target->forceFill($case === '完了'
            ? ['done_at' => now()]
            : ['status' => Status::Closed, 'closed_reason' => ClosedReason::Rejected])->save();
        expect($shown()['unread_count'])->toBe(1)
            ->and(array_column($shown()['data'], 'application_id'))->toBe([$kept->application_id]);

        $target->forceFill($case === '完了'
            ? ['done_at' => null]
            : ['status' => Status::Screening, 'closed_reason' => null])->save();
        expect($shown()['unread_count'])->toBe(2)->and($shown()['data'])->toHaveCount(2);
    })->with(['完了', '終了']);

    it('新しい順で50件まで返す。出ていない分も未読件数に入れ、先のものを既読にすれば出る', function () {
        foreach (range(1, 52) as $minute) {
            reminderSchedule('2027-01-05 10:'.str_pad((string) $minute, 2, '0', STR_PAD_LEFT));
        }
        generateAt('2027-01-05 07:00');
        $ids = Reminder::orderBy('id')->pluck('id');

        $data = $this->getJson('/api/reminders')->assertJsonPath('unread_count', 52)->json('data');
        expect(array_column($data, 'id'))->toBe($ids->reverse()->take(50)->values()->all());

        Reminder::where('id', '!=', $ids->first())->update(['read_at' => now()]);
        $this->getJson('/api/reminders')->assertJsonPath('unread_count', 1)->assertJsonPath('data.0.id', $ids->first());
    });

    it('通知が増えてもSQLの回数は変わらない', function () {
        $count = function () {
            DB::flushQueryLog();
            DB::enableQueryLog();
            $this->getJson('/api/reminders')->assertOk();

            return count(DB::getQueryLog());
        };

        reminderSchedule('2027-01-05 10:00');
        generateAt('2027-01-05 07:00');
        $one = $count();
        Application::factory()->for($this->user)->count(3)->create()
            ->each(fn ($application) => Schedule::factory()->for($application)->create(['scheduled_at' => jst('2027-01-05 10:00')]));
        generateAt('2027-01-05 07:00');

        expect(Reminder::count())->toBe(4)->and($count())->toBe($one);
    });

    it('他人の通知は既読にできず、404を返す', function () {
        Schedule::factory()->create(['scheduled_at' => jst('2027-01-05 10:00')]);
        generateAt('2027-01-05 07:00');
        $other = Reminder::sole();

        $this->postJson("/api/reminders/{$other->id}/read")->assertNotFound();

        expect($other->fresh()->read_at)->toBeNull();
    });

    it('未ログインなら401を返す', function (string $method, string $path) {
        auth()->logout();

        $this->json($method, $path)->assertUnauthorized();
    })->with([['GET', '/api/reminders'], ['POST', '/api/reminders/1/read']]);
});
