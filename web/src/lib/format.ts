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

/** 見ている端末の設定に関係なく、日本時間で出す。例: 1/8(金) 10:00 */
export function dateTime(iso: string): string {
  return DATE_TIME.format(new Date(iso));
}
