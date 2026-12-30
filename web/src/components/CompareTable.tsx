import Link from "next/link";
import { bestValue } from "@/lib/compare";
import type { Application } from "@/lib/types";
import { cn } from "@/lib/utils";
import { JOB_ROWS, type JobRow } from "./jobRows";
import { StatusWithReason } from "./StatusBadge";

const ROWS: JobRow[] = [
  { label: "職種", value: (a) => a.position },
  ...JOB_ROWS,
  { label: "状態", value: (a) => <StatusWithReason application={a} /> },
];

/** 項目名の列を左に固定し、狭い幅では横に動かす。 */
export function CompareTable({ applications }: { applications: Application[] }) {
  return (
    <div className="overflow-x-auto border-t border-l bg-card">
      {/* 罫線を隣と共有すると、固定した列に線が付いてこない。セルごとに右と下だけ引く。 */}
      <table className="w-full border-separate border-spacing-0 [&_td]:border-r [&_td]:border-b [&_td]:px-3 [&_td]:py-1.5 [&_th]:border-r [&_th]:border-b [&_th]:px-3 [&_th]:py-1.5">
        <thead className="bg-th text-left align-top">
          <tr>
            <td className="sticky left-0 z-1 bg-th" />
            {applications.map(({ id, company_name }) => (
              <th key={id} scope="col" className="min-w-40 wrap-anywhere">
                <Link href={`/applications/${id}`} className="text-primary hover:underline">
                  {company_name}
                </Link>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {ROWS.map(({ label, value, best }) => {
            const top = best ? bestValue(applications, best) : null;
            return (
              <tr key={label}>
                <th
                  scope="row"
                  className="sticky left-0 z-1 w-28 min-w-24 bg-th-side text-left align-top font-semibold"
                >
                  {label}
                </th>
                {applications.map((application) => {
                  const isBest = best !== undefined && top !== null && application[best] === top;
                  return (
                    <td
                      key={application.id}
                      data-best={isBest || undefined}
                      className={cn(
                        // relative がないと、下の sr-only が枠の外に出てページ全体が横に広がる。
                        "relative align-top wrap-anywhere whitespace-pre-wrap",
                        isBest && "bg-best font-bold shadow-[inset_3px_0_var(--primary)]",
                      )}
                    >
                      {value(application)}
                      {/* 色と太字は読み上げられないため、言葉でも伝える。 */}
                      {isBest && <span className="sr-only">最良</span>}
                    </td>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
