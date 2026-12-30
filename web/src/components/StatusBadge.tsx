import { STATUS_LABELS } from "@/lib/labels";
import { closedReasonLabel } from "@/lib/status";
import type { Application, Status } from "@/lib/types";
import { cn } from "@/lib/utils";

const COLORS: Record<Status, string> = {
  considering: "bg-considering text-white",
  screening: "bg-screening text-white",
  interviewing: "bg-interviewing text-white",
  offered: "bg-offered text-white",
  // 薄い灰色に白では読みにくいため、文字を濃くする。
  closed: "bg-closed text-foreground",
};

export function StatusBadge({ status }: { status: Status }) {
  return (
    <span className={cn("inline-block rounded-xs px-2 text-xs whitespace-nowrap", COLORS[status])}>
      {STATUS_LABELS[status]}
    </span>
  );
}

type WithReason = Pick<Application, "status" | "closed_reason" | "reached_status">;

/** 状態と、終了した応募なら理由も出す。 */
export function StatusWithReason({ application }: { application: WithReason }) {
  const { status, closed_reason, reached_status } = application;
  return (
    <>
      <StatusBadge status={status} />
      {closed_reason && (
        <>
          {" "}
          <span className="whitespace-nowrap">{closedReasonLabel(closed_reason, reached_status)}</span>
        </>
      )}
    </>
  );
}
