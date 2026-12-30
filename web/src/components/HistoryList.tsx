import { dateTime } from "@/lib/format";
import { STATUS_LABELS } from "@/lib/labels";
import { closedReasonLabel } from "@/lib/status";
import type { StatusHistory } from "@/lib/types";

function describe({ from_status, to_status, closed_reason }: StatusHistory): string {
  const status = STATUS_LABELS[to_status];
  if (from_status === null) return `${status}で登録`;
  return closed_reason ? `${status}（${closedReasonLabel(closed_reason, from_status)}）` : status;
}

/** 状態の履歴。新しい順に出し、取り消した分も線を引いて残す。 */
export function HistoryList({ histories }: { histories: StatusHistory[] }) {
  return (
    <ul aria-label="状態の履歴" className="divide-y border bg-card px-3.5">
      {histories.toReversed().map((history) => (
        <li key={history.id} className="flex flex-wrap gap-x-3 py-1.5">
          <time dateTime={history.changed_at} className="text-muted-foreground">
            {dateTime(history.changed_at)}
          </time>
          {history.reverted_at ? (
            <>
              <del className="text-muted-foreground">{describe(history)}</del>
              <span className="text-muted-foreground">取り消し済み</span>
            </>
          ) : (
            <span>{describe(history)}</span>
          )}
        </li>
      ))}
    </ul>
  );
}
