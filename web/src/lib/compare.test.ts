import { expect, it } from "vitest";
import { application } from "@/test/application";
import { bestValue } from "./compare";

const holidays = (...values: (number | null)[]) => values.map((annual_holidays) => application({ annual_holidays }));
const overtime = (...values: (number | null)[]) => values.map((overtime_hours) => application({ overtime_hours }));

it("年収の上限と年間休日は、最も大きい値を選ぶ", () => {
  expect(bestValue(holidays(120, 128, null), "annual_holidays")).toBe(128);
  expect(bestValue([application({ salary_max: 500 }), application({ salary_max: 600 })], "salary_max")).toBe(600);
});

it("残業は最も小さい値を選ぶ。0時間も値として扱い、未入力は除く", () => {
  expect(bestValue(overtime(20, 0, null), "overtime_hours")).toBe(0);
});

it("すべて未入力なら null", () => {
  expect(bestValue(overtime(null, null), "overtime_hours")).toBeNull();
});

it("値が1件だけなら、比べる相手がないので null", () => {
  expect(bestValue(holidays(90, null, null), "annual_holidays")).toBeNull();
});
