"use client";

import Link from "next/link";
import { dateTime, daysLeft } from "@/lib/format";
import { STATUS_LABELS } from "@/lib/labels";
import type { Status, UpcomingSchedule } from "@/lib/types";
import { useApi } from "@/lib/useApi";
import { cn } from "@/lib/utils";
import { ErrorMessage } from "./ErrorMessage";
import { LinkButton } from "./LinkButton";
import { StatusBadge } from "./StatusBadge";

const COLORS: Record<Status, string> = {
  considering: "border-t-considering",
  screening: "border-t-screening",
  interviewing: "border-t-interviewing",
  offered: "border-t-offered",
  closed: "border-t-closed",
};

interface Response {
  upcoming: UpcomingSchedule[];
  counts: Record<Status, number>;
}

export function Home() {
  const { data, error, reload } = useApi<Response>("/home");

  return (
    <>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-lg font-bold">ホーム</h1>
        <LinkButton href="/applications/new">応募先の追加</LinkButton>
      </div>
      <ErrorMessage error={error} onRetry={reload} />
      {!data && !error && <p role="status">読み込んでいます…</p>}
      {data && (
        <>
          <div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-4">
            <h2 className="font-bold">今日から7日間の予定</h2>
            <Link href="/calendar" className="text-primary hover:underline">
              カレンダー連携
            </Link>
          </div>
          {data.upcoming.length === 0 ? (
            <p>7日以内の予定はありません。</p>
          ) : (
            <Upcoming schedules={data.upcoming} />
          )}
          <h2 className="mt-5 mb-2 font-bold">状態ごとの件数</h2>
          <ul aria-label="状態ごとの件数" className="grid grid-cols-3 gap-px border bg-card md:grid-cols-5">
            {(Object.keys(STATUS_LABELS) as Status[]).map((status) => (
              <li key={status} className="shadow-[0_0_0_1px_var(--border)]">
                <Link
                  href={`/applications?status=${status}`}
                  className={cn("block border-t-4 px-3 py-2 hover:bg-muted", COLORS[status])}
                >
                  {STATUS_LABELS[status]}
                  <span className="block">
                    <b className="text-2xl">{data.counts[status]}</b>件
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}

/** 狭い幅では、会社名を先頭にして1件ずつ積む。 */
function Upcoming({ schedules }: { schedules: UpcomingSchedule[] }) {
  return (
    <table className="w-full border bg-card text-left max-md:block md:[&_td]:border md:[&_td]:px-3 md:[&_td]:py-1.5 [&_th]:border [&_th]:px-3 [&_th]:py-1.5">
      <thead className="bg-th max-md:hidden">
        <tr>
          <th>日時</th>
          <th>あと</th>
          <th>予定</th>
          <th>会社名</th>
          <th>状態</th>
        </tr>
      </thead>
      <tbody className="max-md:block">
        {schedules.map((schedule) => (
          <tr
            key={schedule.id}
            className="max-md:flex max-md:flex-wrap max-md:gap-x-3 max-md:border-b max-md:px-3 max-md:py-2"
          >
            <td className="whitespace-nowrap">{dateTime(schedule.scheduled_at)}</td>
            <td className="whitespace-nowrap">{daysLeft(schedule.scheduled_at)}</td>
            <td className="wrap-anywhere">{schedule.title}</td>
            <td className="wrap-anywhere max-md:-order-1 max-md:w-full">
              <Link
                href={`/applications/${schedule.application_id}`}
                className="font-bold text-primary hover:underline"
              >
                {schedule.company_name}
              </Link>
            </td>
            <td>
              <StatusBadge status={schedule.status} />
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
