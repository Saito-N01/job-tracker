import { dash } from "@/lib/format";
import type { Application } from "@/lib/types";
import { JOB_ROWS, type JobRow } from "./jobRows";

const ROWS: JobRow[] = [
  ...JOB_ROWS,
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
