"use client";

import Link from "next/link";
import { useId } from "react";
import { STAGE_RESULT_LABELS } from "@/lib/labels";
import type { PassRate, StatsRow } from "@/lib/types";
import { useApi } from "@/lib/useApi";
import { ErrorMessage } from "./ErrorMessage";
import { StatusWithReason } from "./StatusBadge";

interface Response {
  screening: PassRate;
  interviewing: PassRate;
  rows: StatsRow[];
}

/** 通過の判定と計算は API が行う。ここでは表示だけをする。 */
export function Stats() {
  const { data, error, reload } = useApi<Response>("/stats");

  return (
    <>
      <div className="mb-3 flex flex-wrap items-baseline gap-x-4">
        <h1 className="text-lg font-bold">集計</h1>
        <p>結果待ちと、通過前に辞退した応募は数えません。</p>
      </div>
      <ErrorMessage error={error} onRetry={reload} />
      {!data && !error && <p role="status">読み込んでいます…</p>}
      {data && (
        <>
          <div className="grid gap-5 md:grid-cols-2">
            <RateCard title="書類の通過率" result={data.screening} />
            <RateCard title="面接の通過率" result={data.interviewing} />
          </div>
          <h2 className="mt-5 mb-2 font-bold">数え方の内訳</h2>
          {data.rows.length === 0 ? (
            <p>まだ応募先がありません。</p>
          ) : (
            <div className="overflow-x-auto bg-card">
              <table className="w-full text-left [&_td]:border [&_td]:px-3 [&_td]:py-1.5 [&_th]:border [&_th]:px-3 [&_th]:py-1.5">
                <thead className="bg-th whitespace-nowrap">
                  <tr>
                    <th>会社名</th>
                    <th>状態</th>
                    <th>書類</th>
                    <th>面接</th>
                  </tr>
                </thead>
                <tbody>
                  {data.rows.map((row) => (
                    <tr key={row.id}>
                      <td className="min-w-32 wrap-anywhere">
                        <Link
                          href={`/applications/${row.id}`}
                          className="font-bold text-primary hover:underline"
                        >
                          {row.company_name}
                        </Link>
                      </td>
                      <td>
                        <StatusWithReason application={row} />
                      </td>
                      <td className="whitespace-nowrap">{STAGE_RESULT_LABELS[row.screening]}</td>
                      <td className="whitespace-nowrap">{STAGE_RESULT_LABELS[row.interviewing]}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </>
  );
}

function RateCard({ title, result: { passed, failed, rate } }: { title: string; result: PassRate }) {
  const titleId = useId();
  return (
    <section aria-labelledby={titleId} className="border bg-card px-4 py-3">
      <h2 id={titleId} className="font-bold">
        {title}
      </h2>
      <p>
        <b className="mr-3 text-4xl">{rate === null ? "-" : `${rate}%`}</b>
        {passed} / {passed + failed}件
      </p>
      {/* 数字と同じ内容を長さで見せるだけなので、読み上げない。 */}
      <div aria-hidden className="mt-2 h-2.5 bg-th">
        <div className="h-full bg-primary" style={{ width: `${rate ?? 0}%` }} />
      </div>
    </section>
  );
}
