"use client";

import Link from "next/link";
import type { Application } from "@/lib/types";
import { useApi } from "@/lib/useApi";
import { CompareTable } from "./CompareTable";
import { ErrorMessage } from "./ErrorMessage";

/** ids は、URLに書かれた「1,2」の形の文字列。正しいかどうかは API が調べる。 */
export function Comparison({ ids }: { ids: string }) {
  const { data, error, reload } = useApi<{ data: Application[] }>(
    `/applications/compare?${new URLSearchParams({ ids })}`,
  );
  // 選び直さないと直らない失敗。前に読めた内容があっても、消えた応募は出し続けない。
  const mustReselect = error?.status === 404 || error?.status === 422;
  const applications = mustReselect ? undefined : data?.data;

  return (
    <>
      <div className="mb-3 flex flex-wrap items-baseline gap-x-4">
        <h1 className="text-lg font-bold">求人の比較</h1>
        {applications && <p>色の付いた欄が、その項目で最も条件の良い値です。</p>}
      </div>
      {mustReselect ? (
        <>
          <p role="alert" className="text-destructive">
            {error.errors.ids?.[0] ?? error.message}
          </p>
          {error.status === 404 && (
            <p>
              選んだ応募先が削除された可能性があります。一覧で選び直してください。前の選択が残っていれば、先に「選択を外す」を押してください。
            </p>
          )}
          <Link href="/applications" className="text-primary hover:underline">
            応募先の一覧へ
          </Link>
        </>
      ) : (
        <>
          <ErrorMessage error={error} onRetry={reload} />
          {!applications && !error && <p role="status">読み込んでいます…</p>}
          {applications && <CompareTable applications={applications} />}
        </>
      )}
    </>
  );
}
