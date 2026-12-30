"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { api } from "@/lib/api";
import { useRefreshReminders } from "@/lib/reminders";
import { closedReasonLabel } from "@/lib/status";
import type { ApplicationDetail as Detail } from "@/lib/types";
import { useApi } from "@/lib/useApi";
import { useSubmit } from "@/lib/useSubmit";
import { ConfirmButton } from "./ConfirmButton";
import { ErrorMessage } from "./ErrorMessage";
import { HistoryList } from "./HistoryList";
import { JobInfo } from "./JobInfo";
import { LinkButton } from "./LinkButton";
import { ScheduleSection } from "./ScheduleSection";
import { StatusActions } from "./StatusActions";
import { StatusBadge } from "./StatusBadge";

export function ApplicationDetail() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { data, error, reload } = useApi<{ data: Detail }>(`/applications/${id}`);
  const deletion = useSubmit();
  const refreshReminders = useRefreshReminders();

  // 前に読めた内容があっても、消えた応募は出し続けない。
  if (error?.status === 404) {
    return (
      <>
        <ErrorMessage error={error} />
        <Link href="/applications" className="text-primary hover:underline">
          応募先の一覧へ
        </Link>
      </>
    );
  }

  if (!data) {
    return error ? (
      <ErrorMessage error={error} onRetry={reload} />
    ) : (
      <p role="status">読み込んでいます…</p>
    );
  }

  const application = data.data;
  const { status, closed_reason, reached_status } = application;

  return (
    <div className="grid gap-4">
      <ErrorMessage error={error} onRetry={reload} />
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="wrap-anywhere">
          <h1 className="text-lg font-bold">{application.company_name}</h1>
          <p>
            {application.position} <StatusBadge status={status} />{" "}
            {closed_reason && closedReasonLabel(closed_reason, reached_status)}
          </p>
        </div>
        <LinkButton href={`/applications/${id}/edit`} variant="outline">
          編集する
        </LinkButton>
      </div>
      <StatusActions application={application} onReload={reload} />
      <div className="grid gap-5 md:grid-cols-2 [&_h2]:mb-1.5 [&_h2]:font-bold">
        <section>
          <h2>求人の内容</h2>
          <JobInfo application={application} />
        </section>
        <div className="grid content-start gap-5">
          <section>
            <h2>予定と振り返り</h2>
            <ScheduleSection
              applicationId={application.id}
              schedules={application.schedules}
              onReload={() => {
                refreshReminders();
                return reload();
              }}
            />
          </section>
          <section>
            <h2>状態の履歴</h2>
            <HistoryList histories={application.histories} />
          </section>
          <div className="grid justify-items-start gap-2">
            <ErrorMessage error={deletion.error} />
            <ConfirmButton
              message="履歴と予定も削除されます。元に戻せません。"
              pending={deletion.pending}
              onConfirm={() =>
                deletion.submit(async () => {
                  await api(`/applications/${id}`, { method: "DELETE" });
                  // 「戻る」で消えた応募の画面に戻らないよう、履歴を置き換える。
                  router.replace("/applications");
                })
              }
            >
              この応募先を削除
            </ConfirmButton>
          </div>
        </div>
      </div>
    </div>
  );
}
