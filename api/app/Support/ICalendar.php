<?php

namespace App\Support;

use Carbon\CarbonInterface;

/** カレンダーの共通形式 iCalendar(RFC 5545)の書き方。何を書くかは呼び出す側が決める。 */
class ICalendar
{
    /** 1行の長さの上限。文字数ではなくバイト数で、行末の改行は含まない。 */
    private const MAX_BYTES = 75;

    /**
     * 項目の値に入れる文字をエスケープする。
     * 改行は項目の区切りなので、そのまま入れると値から偽の予定を作れてしまう。
     */
    public static function text(string $value): string
    {
        // \ を最初に置き換える。後にすると、; などに付けた \ まで二重になる。
        $escaped = str_replace(['\\', ';', ','], ['\\\\', '\\;', '\\,'], $value);
        $escaped = str_replace(["\r\n", "\r", "\n"], '\\n', $escaped);

        // 残りの制御文字は規格で使えない。タブだけは使える。
        return preg_replace('/[\x00-\x08\x0A-\x1F\x7F]/', '', $escaped);
    }

    /** 例: 20270110T050000Z。末尾の Z がUTCを表す。 */
    public static function utc(CarbonInterface $time): string
    {
        return $time->toImmutable()->utc()->format('Ymd\THis\Z');
    }

    /** @param  list<string>  $lines */
    public static function join(array $lines): string
    {
        return implode('', array_map(fn (string $line) => self::fold($line)."\r\n", $lines));
    }

    /** 長い行を折り返す。続きの行は空白で始め、読む側は「改行と空白1つ」を除いて元に戻す。 */
    private static function fold(string $line): string
    {
        $parts = [];
        $limit = self::MAX_BYTES;

        while (strlen($line) > $limit) {
            // 日本語は1文字3バイトなので、文字の途中になるときは手前で切る。
            $parts[] = $head = mb_strcut($line, 0, $limit, 'UTF-8');
            $line = substr($line, strlen($head));
            // 2行目からは、先頭の空白も1バイトに数える。
            $limit = self::MAX_BYTES - 1;
        }

        return implode("\r\n ", [...$parts, $line]);
    }
}
