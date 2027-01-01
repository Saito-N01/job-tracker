import { expect, it } from "vitest";
import { dash, dateTime, dateTimeWithYear, daysLeft, fromJapanInput, salaryRange, stars, toJapanInput } from "./format";

it.each([
  [400, 600, "400〜600万円"],
  [500, 500, "500万円"],
  [400, null, "400万円〜"],
  [null, 500, "〜500万円"],
  [0, 300, "0〜300万円"],
  [null, null, "-"],
])("年収 %s〜%s は %s", (min, max, text) => {
  expect(salaryRange(min, max)).toBe(text);
});

it("未入力は - 、0 はそのまま", () => {
  expect([null, "", undefined, 0, "東京"].map(dash)).toEqual(["-", "-", "-", "0", "東京"]);
});

it("日時は日本時間で出す(UTCでは前日になる時刻)", () => {
  expect(dateTime("2027-01-07T15:30:00.000000Z")).toBe("1/8(金) 0:30");
});

it.each([
  ["2026-12-31T14:59:00Z", "2026/12/31(木) 23:59"],
  ["2026-12-31T15:00:00Z", "1/1(金) 0:00"],
  ["2027-12-31T14:59:00Z", "12/31(金) 23:59"],
  ["2027-12-31T15:00:00Z", "2028/1/1(土) 0:00"],
])("%s は、日本時間で今年でなければ年を付けて %s", (iso, text) => {
  // 日本時間では 2027/1/1 の 0:30。UTC ではまだ 2026年
  expect(dateTime(iso, new Date("2026-12-31T15:30:00Z"))).toBe(text);
});

it("年が要るところでは、年から日本時間で出す", () => {
  expect(dateTimeWithYear("2026-12-31T15:05:00.000000Z")).toBe("2027年1月1日 0:05");
  expect(dateTimeWithYear("2027-01-05T01:30:00.000000Z")).toBe("2027年1月5日 10:30");
});

it("入力欄の日時は、端末の設定に関係なく日本時間で読み書きする", () => {
  expect(toJapanInput("2026-12-31T15:30:00.000000Z")).toBe("2027-01-01T00:30");
  expect(fromJapanInput("2027-01-01T00:30")).toBe("2027-01-01T00:30+09:00");
  expect(fromJapanInput("")).toBeNull();
});

it.each([
  [1, "★☆☆☆☆"],
  [4, "★★★★☆"],
  [5, "★★★★★"],
])("志望度 %s は、黒い星の数で表す", (level, text) => {
  expect(stars(level)).toBe(text);
});

it.each([
  ["2027-01-07T14:59:00Z", "今日"],
  ["2027-01-06T15:00:00Z", "今日"],
  ["2027-01-07T15:00:00Z", "明日"],
  ["2027-01-10T01:00:00Z", "あと3日"],
])("%s までの日数は、日本時間の日付で数えて %s", (iso, text) => {
  // 日本時間では 1/7 の 23:30
  expect(daysLeft(iso, new Date("2027-01-07T14:30:00Z"))).toBe(text);
});
