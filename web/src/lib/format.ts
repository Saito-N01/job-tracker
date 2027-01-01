/** 未入力は - にする。0 は入力された値なので、そのまま出す。 */
export function dash(value: string | number | null | undefined): string {
  return value === null || value === undefined || value === "" ? "-" : String(value);
}

export function salaryRange(min: number | null, max: number | null): string {
  if (min === null && max === null) return "-";
  if (min === max) return `${min}万円`;
  if (max === null) return `${min}万円〜`;
  return `${min ?? ""}〜${max}万円`;
}

const DATE_TIME = new Intl.DateTimeFormat("ja-JP", {
  timeZone: "Asia/Tokyo",
  month: "numeric",
  day: "numeric",
  weekday: "short",
  hour: "numeric",
  minute: "2-digit",
});

const YEAR = new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Tokyo", year: "numeric" });

/**
 * 見ている端末の設定に関係なく、日本時間で出す。今年でなければ年も付ける。
 * 例: 1/8(金) 10:00、2026/12/31(木) 10:00
 */
export function dateTime(iso: string, now = new Date()): string {
  const date = new Date(iso);
  const year = YEAR.format(date);
  return (year === YEAR.format(now) ? "" : `${year}/`) + DATE_TIME.format(date);
}

const DATE_TIME_WITH_YEAR = new Intl.DateTimeFormat("ja-JP", {
  timeZone: "Asia/Tokyo",
  year: "numeric",
  month: "long",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
});

/** 前の年のものと区別したいとき用。例: 2027年1月5日 10:30 */
export function dateTimeWithYear(iso: string): string {
  return DATE_TIME_WITH_YEAR.format(new Date(iso));
}

/** 日本時間の日付が変わるたびに1増える番号。日本は夏時間がなく、常に9時間進んでいる。 */
const japanDay = (time: number) => Math.floor((time + 9 * 60 * 60 * 1000) / (24 * 60 * 60 * 1000));

/** 今日からの日数。24時間ごとではなく、日本時間の日付で数える。例: 今日、明日、あと3日 */
export function daysLeft(iso: string, now = new Date()): string {
  const days = japanDay(Date.parse(iso)) - japanDay(now.getTime());
  return days === 0 ? "今日" : days === 1 ? "明日" : `あと${days}日`;
}

/** <input type="datetime-local"> に入れる、日本時間の値。例: 2027-01-08T10:00 */
export function toJapanInput(iso: string): string {
  // 日本は夏時間がなく、常に9時間進んでいる。
  return new Date(Date.parse(iso) + 9 * 60 * 60 * 1000).toISOString().slice(0, 16);
}

/** 入力された日時を、日本時間として API に送る形にする。 */
export function fromJapanInput(value: string): string | null {
  return value ? `${value}+09:00` : null;
}

/** 志望度(1〜5)を黒い星の数で表す。例: 4 → ★★★★☆ */
export function stars(level: number): string {
  return "★".repeat(level) + "☆".repeat(5 - level);
}
