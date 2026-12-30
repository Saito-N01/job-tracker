import type { Application } from "./types";

/** 良し悪しを数値で比べられる項目 */
export type BestKey = "salary_max" | "annual_holidays" | "overtime_hours";

/** 最も条件の良い値。残業は少ないほど、ほかは多いほど良い。未入力は除き、比べる値が2件なければ null。 */
export function bestValue(applications: Application[], key: BestKey): number | null {
  const values = applications.map((application) => application[key]).filter((value) => value !== null);
  if (values.length < 2) return null;
  return key === "overtime_hours" ? Math.min(...values) : Math.max(...values);
}
