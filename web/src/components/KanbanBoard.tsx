"use client";

import { useRouter } from "next/navigation";
import { type DragEvent, useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import { STATUS_LABELS } from "@/lib/labels";
import { allowedMoves, type Move } from "@/lib/status";
import type { Application, Status } from "@/lib/types";
import { useApi } from "@/lib/useApi";
import { useChange } from "@/lib/useSubmit";
import { cn } from "@/lib/utils";
import { ErrorMessage } from "./ErrorMessage";
import { KanbanCard } from "./KanbanCard";

const COLUMNS = Object.keys(STATUS_LABELS) as Status[];

/** 終了の列に出す上限(API と同じ) */
const CLOSED_LIMIT = 20;

export function KanbanBoard() {
  const router = useRouter();
  const { data, error: loadError, reload } = useApi<{ data: Application[] }>("/applications?view=board");
  const { pending, error, change, clearError } = useChange(reload);
  const [draggedId, setDraggedId] = useState<number>();
  const [movingId, setMovingId] = useState<number>();
  const [notice, setNotice] = useState<{ role: "status" | "alert"; text: string }>();

  const boardRef = useRef<HTMLDivElement>(null);
  const focusId = useRef<number>(undefined);

  // 送信中はボタンが無効になり、移ったカードは作り直されるため、フォーカスが消える。終わったら同じカードに戻す。
  useEffect(() => {
    if (pending || focusId.current === undefined) return;
    const card = boardRef.current?.querySelector(`[data-card="${focusId.current}"]`);
    focusId.current = undefined;
    // 待つ間に別の場所へ移っていたら、横取りしない。
    if (document.activeElement !== document.body) return;
    (card?.querySelector("button") ?? card?.querySelector("a"))?.focus();
  }, [pending]);

  // 別の画面へ移っても、この画面は隠れたまま残る。戻ったときに前の知らせを見せない。
  useEffect(
    () => () => {
      setNotice(undefined);
      clearError();
    },
    [clearError],
  );

  // ドラッグ中に取り直しても、最新の内容で判断する。
  const dragged = data?.data.find((application) => application.id === draggedId);
  const canDrop = (to: Status) =>
    dragged !== undefined && allowedMoves(dragged.status).some((move) => move.to === to);

  // カードは成功して読み直すまで元の列に置く。先に動かさないので、失敗しても戻す処理は要らない。
  function move(application: Application, { to, reason }: Move) {
    setNotice(undefined);
    setMovingId(application.id);
    return change(async () => {
      await api(`/applications/${application.id}/transitions`, {
        method: "POST",
        body: { to, closed_reason: reason, expected_history_id: application.latest_history_id },
      });
      setNotice({
        role: "status",
        text: `${application.company_name}を「${STATUS_LABELS[to]}」に変えました。取り消しは詳細画面でできます。`,
      });
    });
  }

  // 止めないと、ブラウザは落とすのを受け付けない。進めない列でも受け付け、落としたら理由を出す。
  function acceptDrop(event: DragEvent) {
    if (dragged) event.preventDefault();
  }

  function drop(to: Status) {
    setDraggedId(undefined);
    if (!dragged || dragged.status === to) return;

    clearError();
    setNotice(undefined);
    const target = allowedMoves(dragged.status).find((candidate) => candidate.to === to);
    if (!target) {
      setNotice({
        role: "alert",
        text: `${dragged.company_name}は「${STATUS_LABELS[dragged.status]}」から「${STATUS_LABELS[to]}」に変えられません。`,
      });
    } else if (to === "closed") {
      // 終了には理由が必要なので、詳細画面で選ぶ。closing は、移った理由を詳細画面に出すための印。
      router.push(`/applications/${dragged.id}?closing=1`);
    } else {
      void move(dragged, target);
    }
  }

  return (
    <>
      <div className="flex flex-wrap items-baseline gap-x-4">
        <h1 className="text-lg font-bold">かんばん</h1>
        <p>カードをドラッグするか、「状態を変える」から選びます。</p>
      </div>
      {/* 下のカードを動かしたときも見えるよう、上端に留める。知らせが出てもカードの位置がずれないよう、1行分を空けておく。 */}
      <div className="sticky top-0 z-10 min-h-8 bg-background [&>*]:py-1.5">
        <ErrorMessage error={error} />
        <ErrorMessage error={loadError} onRetry={reload} />
        {notice && (
          <p role={notice.role} className={cn(notice.role === "alert" && "text-destructive")}>
            {notice.text}
          </p>
        )}
      </div>
      {!data && !loadError && <p role="status">読み込んでいます…</p>}
      {data && (
        // カードが多くても列の見出しが見えるよう、高さを画面に収めて中を動かす。引いた分は、上の知らせ(2行まで)と下の余白。
        <div
          ref={boardRef}
          className="grid max-h-[calc(100dvh-5rem)] scroll-pt-10 grid-cols-[repeat(5,minmax(170px,1fr))] gap-2.5 overflow-auto"
        >
          {COLUMNS.map((status) => {
            const cards = data.data.filter((application) => application.status === status);
            const limited = status === "closed" && cards.length >= CLOSED_LIMIT;
            return (
              <section
                key={status}
                aria-label={STATUS_LABELS[status]}
                onDragEnter={acceptDrop}
                onDragOver={acceptDrop}
                onDrop={(event) => {
                  event.preventDefault();
                  drop(status);
                }}
                className={cn(
                  "grid min-h-60 content-start gap-2 border-2 border-transparent bg-th px-2 pb-2",
                  canDrop(status) && "border-dashed border-primary",
                )}
              >
                <h2 className="sticky top-0 z-1 flex justify-between bg-th pt-2 font-bold">
                  {STATUS_LABELS[status]}
                  <span>{limited ? `新しい${CLOSED_LIMIT}件` : `${cards.length}件`}</span>
                </h2>
                {cards.length === 0 && <p>ありません</p>}
                {cards.map((application) => (
                  <KanbanCard
                    key={application.id}
                    application={application}
                    disabled={pending}
                    moving={pending && movingId === application.id}
                    onMove={(target) => {
                      focusId.current = application.id;
                      void move(application, target);
                    }}
                    onDragStart={() => setDraggedId(application.id)}
                    onDragEnd={() => setDraggedId(undefined)}
                  />
                ))}
              </section>
            );
          })}
        </div>
      )}
    </>
  );
}
