import { expect, it } from "vitest";
import { dash, dateTime, salaryRange } from "./format";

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
