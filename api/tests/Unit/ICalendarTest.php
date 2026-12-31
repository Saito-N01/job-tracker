<?php

use App\Support\ICalendar;

it('値の記号と改行をエスケープし、ほかの制御文字を除く', function (string $value, string $expected) {
    expect(ICalendar::text($value))->toBe($expected);
})->with([
    '記号' => ['a\\b;c,d', 'a\\\\b\\;c\\,d'],
    '3種類の改行' => ["1行目\r\n2行目\n3行目\r4行目", '1行目\\n2行目\\n3行目\\n4行目'],
    '制御文字。タブは残す' => ["a\0b\x07c\td\x7Fe", "abc\tde"],
    '何も変えない文字' => ['株式会社 青空:「一次」"面接"😀', '株式会社 青空:「一次」"面接"😀'],
]);

it('日時をUTCで書く', function () {
    expect(ICalendar::utc(jst('2027-01-10 14:00')))->toBe('20270110T050000Z');
});

it('UTC以外の日時も、UTCに直して書き、元の日時は変えない', function () {
    $time = now()->setTimezone('Asia/Tokyo')->setDateTime(2027, 1, 10, 0, 30);

    expect(ICalendar::utc($time))->toBe('20270109T153000Z')
        ->and($time->format('Y-m-d H:i'))->toBe('2027-01-10 00:30');
});

it('各行をCRLFで終える', function () {
    expect(ICalendar::join(['BEGIN:VCALENDAR', 'END:VCALENDAR']))
        ->toBe("BEGIN:VCALENDAR\r\nEND:VCALENDAR\r\n");
});

it('75バイトまでの行は折り返さない', function () {
    $line = str_repeat('a', 75);

    expect(ICalendar::join([$line]))->toBe("{$line}\r\n");
});

it('75バイトを超える行を、文字の途中で切らずに折り返す', function (string $line) {
    $result = ICalendar::join([$line]);
    $parts = explode("\r\n", substr($result, 0, -2));

    expect(count($parts))->toBeGreaterThan(1);
    foreach ($parts as $part) {
        expect(strlen($part))->toBeLessThanOrEqual(75)
            ->and(mb_check_encoding($part, 'UTF-8'))->toBeTrue();
    }
    // 「改行と空白1つ」を取り除くと、元の行に戻る。
    expect(str_replace("\r\n ", '', $result))->toBe("{$line}\r\n");
})->with([
    '76バイト' => [str_repeat('a', 76)],
    '3行になる長さ' => [str_repeat('a', 75 + 74 + 1)],
    '長い日本語' => ['SUMMARY:'.str_repeat('あ', 200)],
    '絵文字' => ['SUMMARY:'.str_repeat('😀', 50)],
    '空白が続く' => ['SUMMARY:'.str_repeat(' ', 200)],
]);
