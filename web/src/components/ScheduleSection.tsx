import { useState } from "react";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import { dateTime } from "@/lib/format";
import { SCHEDULE_TYPE_LABELS } from "@/lib/labels";
import type { Schedule } from "@/lib/types";
import { confirmLeave } from "@/lib/unsaved";
import { useChange } from "@/lib/useSubmit";
import { cn } from "@/lib/utils";
import { ConfirmButton } from "./ConfirmButton";
import { ErrorMessage } from "./ErrorMessage";
import { ScheduleForm } from "./ScheduleForm";

interface Props {
  applicationId: number;
  schedules: Schedule[];
  onReload: () => Promise<void>;
}

/** 予定と振り返り。入力欄は一度に1つだけ開く。 */
export function ScheduleSection({ applicationId, schedules, onReload }: Props) {
  // 失敗の理由は、対象の予定が消えても残るよう、行ではなくここで持つ。
  const { pending, error, change, clearError } = useChange(onReload);
  const [editing, setEditing] = useState<number | "new" | null>(null);

  function open(target: number | "new" | null) {
    clearError();
    setEditing(target);
  }

  const save = (path: string, method: "POST" | "PATCH", body: Record<string, unknown>) =>
    change(async () => {
      await api(path, { method, body });
      setEditing(null);
    });

  const form = { pending, error, onCancel: () => open(null) };

  return (
    <div className="border bg-card px-3.5 py-2">
      <ErrorMessage error={error} />
      {schedules.length === 0 && <p>予定はありません。</p>}
      <ul className="divide-y">
        {schedules.map((schedule) => {
          const { id, title, done_at } = schedule;
          const path = `/schedules/${id}`;
          return (
            <li key={id} className="py-2">
              {editing === id ? (
                <ScheduleForm
                  {...form}
                  initial={schedule}
                  onSubmit={(values) => save(path, "PATCH", values)}
                />
              ) : (
                <>
                  <p className={cn("wrap-anywhere", done_at && "text-muted-foreground")}>
                    <time dateTime={schedule.scheduled_at}>{dateTime(schedule.scheduled_at)}</time>{" "}
                    <b>{title}</b> {SCHEDULE_TYPE_LABELS[schedule.type]}
                    {done_at && "・完了"}
                  </p>
                  {schedule.review_memo && (
                    <p className="mt-1 border-l-3 pl-2 wrap-anywhere whitespace-pre-wrap">
                      {schedule.review_memo}
                    </p>
                  )}
                  <div className="mt-1.5 flex flex-wrap gap-2">
                    <Button
                      variant="outline"
                      aria-label={`${title}を${done_at ? "未完了に戻す" : "完了にする"}`}
                      disabled={pending}
                      onClick={() =>
                        change(() => api(path, { method: "PATCH", body: { done: !done_at } }))
                      }
                    >
                      {done_at ? "未完了に戻す" : "完了にする"}
                    </Button>
                    <Button
                      variant="outline"
                      aria-label={`${title}を編集`}
                      disabled={pending}
                      onClick={() => confirmLeave() && open(id)}
                    >
                      編集・振り返り
                    </Button>
                    <ConfirmButton
                      label={`${title}を削除`}
                      message="この予定を削除します。元に戻せません。"
                      pending={pending}
                      onConfirm={() => change(() => api(path, { method: "DELETE" }))}
                    >
                      削除
                    </ConfirmButton>
                  </div>
                </>
              )}
            </li>
          );
        })}
      </ul>
      {editing === "new" ? (
        <ScheduleForm
          {...form}
          onSubmit={(values) => save(`/applications/${applicationId}/schedules`, "POST", values)}
        />
      ) : (
        <Button
          variant="outline"
          className="my-1.5"
          disabled={pending}
          onClick={() => confirmLeave() && open("new")}
        >
          予定を追加
        </Button>
      )}
    </div>
  );
}
