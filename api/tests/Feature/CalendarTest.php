<?php

use App\Enums\ClosedReason;
use App\Enums\ScheduleType;
use App\Enums\Status;
use App\Models\Application;
use App\Models\Schedule;
use App\Models\User;
use App\Services\CalendarFeed;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->user = User::factory()->create();
    $this->application = Application::factory()->for($this->user)->create(['company_name' => '青空システム']);
    $this->path = calendarPath($this->user);
});

function calendarPath(User $user): string
{
    return '/api/calendar/'.app(CalendarFeed::class)->issue($user).'.ics';
}

/** 折り返しを戻した内容を、1行ずつの配列で返す。 */
function calendarLines(string $path): array
{
    $content = test()->get($path)->assertOk()->content();

    return explode("\r\n", str_replace("\r\n ", '', $content));
}

/** 指定した項目の値だけを集める。例: UID */
function calendarValues(string $path, string $name): array
{
    return collect(calendarLines($path))
        ->filter(fn (string $line) => str_starts_with($line, "{$name}:"))
        ->map(fn (string $line) => substr($line, strlen($name) + 1))
        ->values()
        ->all();
}

it('ログインなしで、予定をカレンダーの形式で返す', function () {
    config(['app.url' => 'https://jobs.example']);
    $this->travelTo('2027-01-05 01:00:00');
    $schedule = Schedule::factory()->for($this->application)->create([
        'title' => '一次面接',
        'scheduled_at' => jst('2027-01-10 14:00'),
    ]);

    $response = $this->get($this->path)->assertOk()->assertHeader('Content-Type', 'text/calendar; charset=utf-8');

    expect($response->headers->get('Cache-Control'))->toContain('no-store')
        ->and($response->content())->toEndWith("END:VCALENDAR\r\n")
        ->and(calendarLines($this->path))->toBe([
            'BEGIN:VCALENDAR',
            'VERSION:2.0',
            'PRODID:-//job-tracker//JA',
            'X-WR-CALNAME:転職活動',
            'BEGIN:VTIMEZONE',
            'TZID:Asia/Tokyo',
            'BEGIN:STANDARD',
            'DTSTART:19700101T000000',
            'TZOFFSETFROM:+0900',
            'TZOFFSETTO:+0900',
            'TZNAME:JST',
            'END:STANDARD',
            'END:VTIMEZONE',
            'BEGIN:VEVENT',
            "UID:schedule-{$schedule->id}@job-tracker",
            'DTSTAMP:20270105T010000Z',
            'DTSTART:20270110T050000Z',
            'DTEND:20270110T060000Z',
            'SUMMARY:青空システム 一次面接',
            "DESCRIPTION:種類: 面接\\nhttps://jobs.example/applications/{$this->application->id}",
            'END:VEVENT',
            'END:VCALENDAR',
            '',
        ]);
});

it('予定の種類を日本語で書く', function (ScheduleType $type, string $label) {
    Schedule::factory()->for($this->application)->create(['type' => $type]);

    expect(calendarValues($this->path, 'DESCRIPTION')[0])->toStartWith("種類: {$label}\\n");
})->with([
    [ScheduleType::Casual, 'カジュアル面談'],
    [ScheduleType::Interview, '面接'],
    [ScheduleType::Test, '試験・検査'],
    [ScheduleType::Deadline, '期限'],
    [ScheduleType::Other, 'その他'],
]);

it('期限には終了時刻を付けない', function () {
    Schedule::factory()->for($this->application)->create(['type' => ScheduleType::Deadline]);

    expect(calendarValues($this->path, 'UID'))->toHaveCount(1)
        ->and(calendarValues($this->path, 'DTEND'))->toBe([]);
});

it('メモ、振り返り、求人の情報を渡さない', function () {
    $this->application->update([
        'position' => '秘密の職種', 'memo' => '秘密のメモ', 'pros' => '秘密の良い点', 'cons' => '秘密の気になる点',
        'tech_stack' => '秘密の技術', 'location' => '秘密の勤務地', 'source' => '秘密の経路',
        'job_url' => 'https://secret.example', 'salary_min' => 7654, 'salary_max' => 8765,
    ]);
    Schedule::factory()->for($this->application)->create(['review_memo' => '秘密の振り返り']);

    $content = implode("\n", calendarLines($this->path));

    expect($content)->toContain('BEGIN:VEVENT')
        ->not->toContain('秘密')
        ->not->toContain('secret.example')
        ->not->toContain('7654')
        ->not->toContain('8765')
        ->not->toContain($this->user->email);
});

it('ほかの人の予定と、終了した応募先の予定を含まない', function () {
    $closed = Application::factory()->for($this->user)->status(Status::Closed, ClosedReason::Rejected)->create();
    Schedule::factory()->for($closed)->create();
    Schedule::factory()->create();
    $mine = Schedule::factory()->for($this->application)->create();

    expect(calendarValues($this->path, 'UID'))->toBe(["schedule-{$mine->id}@job-tracker"]);
});

it('過去の予定と完了した予定も、日時の順に含む', function () {
    $future = Schedule::factory()->for($this->application)->create(['scheduled_at' => now()->addDay()]);
    $past = Schedule::factory()->for($this->application)->create(['scheduled_at' => now()->subYear(), 'done_at' => now()]);

    expect(calendarValues($this->path, 'UID'))->toBe([
        "schedule-{$past->id}@job-tracker",
        "schedule-{$future->id}@job-tracker",
    ]);
});

it('予定が0件でも、部品を1つ含むカレンダーを返す', function () {
    expect(calendarValues($this->path, 'BEGIN'))->toBe(['VCALENDAR', 'VTIMEZONE', 'STANDARD']);
});

it('日時を変えてもUIDは同じで、DTSTAMPは新しくなる', function () {
    $this->travelTo('2027-01-05 01:00:00');
    $schedule = Schedule::factory()->for($this->application)->create();
    $uid = calendarValues($this->path, 'UID');

    $this->travelTo('2027-01-06 01:00:00');
    $schedule->update(['scheduled_at' => '2027-02-01 03:00:00']);

    expect(calendarValues($this->path, 'UID'))->toBe($uid)
        ->and(calendarValues($this->path, 'DTSTAMP'))->toBe(['20270106T010000Z'])
        ->and(calendarValues($this->path, 'DTSTART'))->toContain('20270201T030000Z');
});

it('会社名だけを変えても、DTSTAMPは新しくなる', function () {
    $this->travelTo('2027-01-05 01:00:00');
    Schedule::factory()->for($this->application)->create();

    $this->travelTo('2027-01-07 01:00:00');
    $this->application->update(['company_name' => '海辺ソフト']);

    expect(calendarValues($this->path, 'DTSTAMP'))->toBe(['20270107T010000Z'])
        ->and(calendarValues($this->path, 'SUMMARY')[0])->toStartWith('海辺ソフト ');
});

it('削除した予定は消える', function () {
    $schedule = Schedule::factory()->for($this->application)->create();
    expect(calendarValues($this->path, 'UID'))->toHaveCount(1);

    $schedule->delete();

    expect(calendarValues($this->path, 'UID'))->toBe([]);
});

it('会社名や予定名に改行があっても、項目は増えない', function () {
    $evil = "A\r\nEND:VEVENT\r\nBEGIN:VEVENT\r\nSUMMARY:偽の予定";
    // 画面からの入力では100文字まで。DBに入った後の書き出しだけを確かめる。
    $this->application->update(['company_name' => $evil]);
    Schedule::factory()->for($this->application)->create(['title' => $evil]);

    expect(calendarValues($this->path, 'BEGIN'))->toBe(['VCALENDAR', 'VTIMEZONE', 'STANDARD', 'VEVENT'])
        ->and(calendarValues($this->path, 'SUMMARY'))->toHaveCount(1);
});

describe('使えないURL', function () {
    it('作り直す前のURLは404を返す', function () {
        $new = calendarPath($this->user);

        $this->get($this->path)->assertNotFound()->assertExactJson(['message' => '見つかりませんでした。']);
        $this->get($new)->assertOk();
    });

    it('止めたURLは404を返す', function () {
        $this->get($this->path)->assertOk();

        app(CalendarFeed::class)->stop($this->user);

        $this->get($this->path)->assertNotFound();
    });

    it('期限の過ぎたデモは、削除される前でも404を返す', function () {
        $this->user->forceFill(['demo_expires_at' => now()->addMinute()])->save();
        $this->get($this->path)->assertOk();

        $this->travel(1)->minutes();
        $this->get($this->path)->assertNotFound();
    });

    it('形の違う文字列は404を返す', function (string $name) {
        $this->get("/api/calendar/{$name}")->assertNotFound()->assertExactJson(['message' => '見つかりませんでした。']);
    })->with([
        '存在しない48文字' => [str_repeat('a', 48).'.ics'],
        '47文字' => [str_repeat('a', 47).'.ics'],
        '49文字' => [str_repeat('a', 49).'.ics'],
        '記号入り' => [str_repeat('a', 47).'-.ics'],
        '拡張子なし' => [str_repeat('a', 48)],
    ]);
});

it('同じURLは1分に30回まで', function () {
    $other = calendarPath(User::factory()->create());

    foreach (range(1, 30) as $ignored) {
        $this->get($this->path)->assertOk();
    }
    $this->get($this->path)->assertTooManyRequests()->assertHeader('Retry-After');
    $this->get($other)->assertOk();

    $this->travel(61)->seconds();
    $this->get($this->path)->assertOk();
});

it('存在しないURLでは、回数の記録を増やさない', function () {
    // 毎回違うURLを開かれると、記録だけが増え続けるため。
    $records = fn () => count(Cache::store()->getStore()->all());
    $before = $records();

    foreach (['a', 'b', 'c'] as $letter) {
        $this->get('/api/calendar/'.str_repeat($letter, 48).'.ics')->assertNotFound();
    }
    expect($records())->toBe($before);

    // 存在するURLなら記録する。上の確認が、いつも通るだけになっていないかを見る。
    $this->get($this->path)->assertOk();
    expect($records())->toBeGreaterThan($before);
});

it('応募先が増えても、SQLの回数は変わらない', function () {
    $count = function () {
        DB::flushQueryLog();
        DB::enableQueryLog();
        $this->get($this->path)->assertOk();

        return count(DB::getQueryLog());
    };
    Schedule::factory()->for($this->application)->create();
    $one = $count();

    Application::factory()->for($this->user)->count(3)->create()
        ->each(fn (Application $application) => Schedule::factory()->for($application)->create());

    expect($count())->toBe($one);
});
