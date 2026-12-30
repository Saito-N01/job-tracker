import type { ReactNode } from "react";
import { dash, salaryRange, stars } from "@/lib/format";
import { EMPLOYMENT_TYPE_LABELS, WORK_STYLE_LABELS } from "@/lib/labels";
import type { Application } from "@/lib/types";

/** 単位を付ける。未入力なら単位も付けず - にする。 */
const withUnit = (value: number | null, unit: string) =>
  dash(value === null ? null : `${value.toLocaleString("ja-JP")}${unit}`);

const ROWS: { label: string; value: (application: Application) => ReactNode }[] = [
  { label: "従業員数", value: (a) => withUnit(a.employee_count, "名") },
  { label: "年収", value: (a) => salaryRange(a.salary_min, a.salary_max) },
  { label: "勤務地", value: (a) => dash(a.location) },
  { label: "働き方", value: (a) => dash(a.work_style && WORK_STYLE_LABELS[a.work_style]) },
  {
    label: "雇用形態",
    value: (a) => dash(a.employment_type && EMPLOYMENT_TYPE_LABELS[a.employment_type]),
  },
  { label: "年間休日", value: (a) => withUnit(a.annual_holidays, "日") },
  { label: "平均残業時間", value: (a) => withUnit(a.overtime_hours, "時間/月") },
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
  { label: "応募経路", value: (a) => dash(a.source) },
  {
    label: "求人のURL",
    value: (a) =>
      a.job_url ? (
        // API が http と https だけに限っている。開いた先からこの画面を操作させない。
        <a href={a.job_url} target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">
          {a.job_url}
        </a>
      ) : (
        "-"
      ),
  },
  { label: "メモ", value: (a) => dash(a.memo) },
];

export function JobInfo({ application }: { application: Application }) {
  return (
    <table className="w-full border bg-card [&_td]:border [&_td]:px-3 [&_td]:py-1.5 [&_th]:border [&_th]:px-3 [&_th]:py-1.5">
      <tbody>
        {ROWS.map(({ label, value }) => (
          <tr key={label}>
            <th scope="row" className="w-28 bg-th-side text-left align-top font-semibold">
              {label}
            </th>
            <td className="wrap-anywhere whitespace-pre-wrap">{value(application)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
