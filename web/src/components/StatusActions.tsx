import { useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import { advanceLabel, allowedMoves, STAGES } from "@/lib/status";
import type { ApplicationDetail } from "@/lib/types";
import { useChange } from "@/lib/useSubmit";
import { ErrorMessage } from "./ErrorMessage";
import { ProgressLine } from "./ProgressLine";

interface Props {
  application: ApplicationDetail;
  onReload: () => Promise<void>;
}

/** 選考の進行線と、状態を変えるボタン。 */
export function StatusActions({ application, onReload }: Props) {
  const { pending, error, change } = useChange(onReload);
  const { id, status, histories } = application;
  const moves = allowedMoves(status);
  // かんばんの「終了」の列に落として移ってきた。
  const closing = useSearchParams().has("closing");
  // 登録の履歴は取り消せない。
  const canUndo = histories.filter((history) => history.reverted_at === null).length > 1;

  // 見ている履歴のIDを一緒に送り、別の画面での変更を上書きしない。
  const send = (action: "transitions" | "undo", body: object = {}) =>
    change(async () => {
      await api(`/applications/${id}/${action}`, {
        method: "POST",
        body: { ...body, expected_history_id: application.latest_history_id },
      });
      // 案内の役目は終わり。残すと、終了を取り消したときにまた出る。待つ間に移った別の画面のURLは変えない。
      const path = `/applications/${id}`;
      if (closing && window.location.pathname === path) window.history.replaceState(null, "", path);
    });

  return (
    <section aria-label="選考の状態" className="grid gap-3 border bg-card p-3.5">
      <ProgressLine
        reachedStatus={application.reached_status}
        closedReason={application.closed_reason}
      />
      {/* 押した後もボタンの位置を変えない。続けて押したときに、別の操作になるのを防ぐ。 */}
      <div className="flex flex-wrap gap-2">
        {STAGES.map((to) => (
          <Button
            key={to}
            disabled={pending || !moves.some((move) => move.to === to)}
            onClick={() => send("transitions", { to })}
          >
            {advanceLabel(to)}
          </Button>
        ))}
        <Button variant="outline" disabled={pending || !canUndo} onClick={() => send("undo")}>
          直前の変更を取り消す
        </Button>
      </div>
      {status !== "closed" && (
        <div className="flex flex-wrap gap-2">
          {closing && (
            <p role="status" className="w-full bg-best px-2.5 py-1.5">
              かんばんで「終了」に移したため、この画面を開きました。終了の理由を選んでください。
            </p>
          )}
          {moves
            .filter((move) => move.to === "closed")
            .map(({ to, reason, label }) => (
              <Button
                key={reason}
                variant="outline"
                disabled={pending}
                onClick={() => send("transitions", { to, closed_reason: reason })}
              >
                {label}
              </Button>
            ))}
        </div>
      )}
      <ErrorMessage error={error} />
    </section>
  );
}
