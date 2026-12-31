<?php

namespace App\Services;

use App\Enums\ScheduleType;
use App\Enums\Status;
use App\Models\Schedule;
use App\Models\User;
use App\Support\ICalendar;
use Illuminate\Support\Str;

/** 外部のカレンダーが予定を読むためのURL。URLの中の文字列が、ログインの代わりの合鍵になる。 */
class CalendarFeed
{
    private const TOKEN_LENGTH = 48;

    /** 新しい文字列を返す。元の値を見られるのはこのときだけで、前のURLは使えなくなる。 */
    public function issue(User $user): string
    {
        $token = Str::random(self::TOKEN_LENGTH);

        $user->forceFill([
            'calendar_token_hash' => $this->hash($token),
            // DBは秒までしか持たないため、返す値と保存した値をそろえる。
            'calendar_token_created_at' => now()->startOfSecond(),
        ])->save();

        return $token;
    }

    public function stop(User $user): void
    {
        $user->forceFill([
            'calendar_token_hash' => null,
            'calendar_token_created_at' => null,
        ])->save();
    }

    /** 文字列の持ち主を探す。止めたものや作り直す前のものは、ハッシュ値が残っていないので見つからない。 */
    public function findUser(#[\SensitiveParameter] string $token): ?User
    {
        return User::where('calendar_token_hash', $this->hash($token))
            // デモの削除は1時間ごとなので、期限が過ぎてもまだ残っていることがある。
            ->where(fn ($query) => $query->whereNull('demo_expires_at')->orWhere('demo_expires_at', '>', now()))
            ->first();
    }

    /** 終了していない応募先の予定を、すべて書き出す。前回から変わった分ではなく、毎回全件を渡す。 */
    public function render(User $user): string
    {
        $events = $user->schedules()
            ->with('application')
            ->where('applications.status', '!=', Status::Closed)
            ->orderBy('scheduled_at')
            ->orderBy('schedules.id')
            ->get()
            ->flatMap(fn (Schedule $schedule) => $this->event($schedule));

        return ICalendar::join([
            'BEGIN:VCALENDAR',
            'VERSION:2.0',
            'PRODID:-//job-tracker//JA',
            'X-WR-CALNAME:転職活動',
            // 規格では部品が1つ以上必要。予定が0件でも満たせるよう、日本時間の定義を常に入れる。
            'BEGIN:VTIMEZONE',
            'TZID:Asia/Tokyo',
            'BEGIN:STANDARD',
            'DTSTART:19700101T000000',
            'TZOFFSETFROM:+0900',
            'TZOFFSETTO:+0900',
            'TZNAME:JST',
            'END:STANDARD',
            'END:VTIMEZONE',
            ...$events,
            'END:VCALENDAR',
        ]);
    }

    /**
     * 外部に渡すのは、ここに書いた項目だけ。メモや求人の情報は入れない。
     *
     * @return list<string>
     */
    private function event(Schedule $schedule): array
    {
        $application = $schedule->application;
        $start = $schedule->scheduled_at;
        $url = config('app.url')."/applications/{$application->id}";

        return [
            'BEGIN:VEVENT',
            // 変えないことで、日時を直しても、カレンダー側で同じ予定として更新される。
            "UID:schedule-{$schedule->id}@job-tracker",
            'DTSTAMP:'.ICalendar::utc($schedule->updated_at->max($application->updated_at)),
            'DTSTART:'.ICalendar::utc($start),
            // 終了時刻は持っていないため、1時間とみなす。期限は時刻だけを示す。
            ...($schedule->type === ScheduleType::Deadline ? [] : ['DTEND:'.ICalendar::utc($start->copy()->addHour())]),
            'SUMMARY:'.ICalendar::text("{$application->company_name} {$schedule->title}"),
            'DESCRIPTION:'.ICalendar::text("種類: {$schedule->type->label()}\n{$url}"),
            'END:VEVENT',
        ];
    }

    /** 十分に長い乱数は推測できないため、パスワードと違い、検索できる速いハッシュでよい。 */
    private function hash(#[\SensitiveParameter] string $token): string
    {
        return hash('sha256', $token);
    }
}
