import type { ReactNode } from "react";
import type { BestKey } from "@/lib/compare";
import { dash, salaryRange, stars } from "@/lib/format";
import { EMPLOYMENT_TYPE_LABELS, WORK_STYLE_LABELS } from "@/lib/labels";
import type { Application } from "@/lib/types";

/** 単位を付ける。未入力なら単位も付けず - にする。 */
const withUnit = (value: number | null, unit: string) =>
  dash(value === null ? null : `${value.toLocaleString("ja-JP")}${unit}`);

export interface JobRow {
  label: string;
  value: (application: Application) => ReactNode;
  /** 比較で、最も良い値を強調するときに見る項目 */
  best?: BestKey;
}

/** 詳細画面と比較画面の両方に出す行。 */
export const JOB_ROWS: JobRow[] = [
  { label: "従業員数", value: (a) => withUnit(a.employee_count, "名") },
  { label: "年収", value: (a) => salaryRange(a.salary_min, a.salary_max), best: "salary_max" },
  { label: "勤務地", value: (a) => dash(a.location) },
  { label: "働き方", value: (a) => dash(a.work_style && WORK_STYLE_LABELS[a.work_style]) },
  {
    label: "雇用形態",
    value: (a) => dash(a.employment_type && EMPLOYMENT_TYPE_LABELS[a.employment_type]),
  },
  { label: "年間休日", value: (a) => withUnit(a.annual_holidays, "日"), best: "annual_holidays" },
  {
    label: "平均残業時間",
    value: (a) => withUnit(a.overtime_hours, "時間/月"),
    best: "overtime_hours",
  },
  { label: "使用技術", value: (a) => dash(a.tech_stack) },
  {
    label: "志望度",
    value: (a) =>
      a.interest_level === null ? (
        "-"
      ) : (
        <span role="img" aria-label={`5段階中${a.interest_level}`}>
          {stars(a.interest_level)}
        </span>
      ),
  },
  { label: "良い点", value: (a) => dash(a.pros) },
  { label: "気になる点", value: (a) => dash(a.cons) },
];
