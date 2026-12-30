import Link from "next/link";
import { dash, dateTime, salaryRange } from "@/lib/format";
import { WORK_STYLE_LABELS } from "@/lib/labels";
import type { Application } from "@/lib/types";
import { ProgressLine } from "./ProgressLine";

/** 比較できる件数の上限(API と同じ) */
const MAX_SELECTED = 4;

interface Props {
  applications: Application[];
  selected: number[];
  onToggle: (id: number) => void;
}

/** 狭い幅では、1社ずつ縦に積んで表示する。 */
export function ApplicationTable({ applications, selected, onToggle }: Props) {
  return (
    <table className="w-full border bg-card max-md:block [&_td]:px-3 [&_td]:py-1.5 md:[&_td]:border md:[&_th]:border">
      <thead className="bg-th text-left whitespace-nowrap max-md:hidden [&_th]:px-3 [&_th]:py-1.5 [&_th]:font-semibold">
        <tr>
          <th>
            <span className="sr-only">比較に追加</span>
          </th>
          <th>会社名と職種</th>
          <th>選考の進み具合</th>
          <th>次の予定</th>
          <th>年収</th>
          <th>働き方</th>
        </tr>
      </thead>
      <tbody className="max-md:block">
        {applications.map((application) => {
          const { id, company_name, next_schedule, work_style } = application;
          const checked = selected.includes(id);
          return (
            <tr
              key={id}
              className="max-md:grid max-md:grid-cols-[40px_1fr] max-md:border-b max-md:py-1.5 max-md:[&>td:not(:first-child)]:col-start-2"
            >
              <td className="max-md:row-span-5">
                <input
                  type="checkbox"
                  aria-label={`${company_name}を比較に追加`}
                  checked={checked}
                  disabled={!checked && selected.length >= MAX_SELECTED}
                  onChange={() => onToggle(id)}
                  className="size-4 accent-primary"
                />
              </td>
              <td className="wrap-anywhere">
                <Link href={`/applications/${id}`} className="font-bold text-primary hover:underline">
                  {company_name}
                </Link>
                <p>{application.position}</p>
              </td>
              <td>
                <ProgressLine
                  reachedStatus={application.reached_status}
                  closedReason={application.closed_reason}
                />
              </td>
              <td className="wrap-anywhere">
                <MobileLabel>次の予定</MobileLabel>
                {next_schedule
                  ? `${dateTime(next_schedule.scheduled_at)} ${next_schedule.title}`
                  : "-"}
              </td>
              <td className="md:whitespace-nowrap">
                <MobileLabel>年収</MobileLabel>
                {salaryRange(application.salary_min, application.salary_max)}
              </td>
              <td className="md:whitespace-nowrap">
                <MobileLabel>働き方</MobileLabel>
                {dash(work_style && WORK_STYLE_LABELS[work_style])}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

/** 縦に積むと見出し行が消えるため、代わりに項目名を付ける。 */
function MobileLabel({ children }: { children: string }) {
  return <span className="mr-1 text-muted-foreground md:hidden">{children}</span>;
}
