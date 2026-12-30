import Link from "next/link";
import { dateTime, salaryRange } from "@/lib/format";
import { closedReasonLabel, type Move } from "@/lib/status";
import type { Application, Status } from "@/lib/types";
import { cn } from "@/lib/utils";
import { MoveMenu } from "./MoveMenu";

const COLORS: Record<Status, string> = {
  considering: "border-l-considering",
  screening: "border-l-screening",
  interviewing: "border-l-interviewing",
  offered: "border-l-offered",
  closed: "border-l-closed",
};

interface Props {
  application: Application;
  /** どれかのカードの変更を送っている間は、すべて動かせなくする */
  disabled: boolean;
  /** このカードの変更を送っている */
  moving: boolean;
  onMove: (move: Move) => void;
  onDragStart: () => void;
  onDragEnd: () => void;
}

export function KanbanCard({ application, disabled, moving, onMove, onDragStart, onDragEnd }: Props) {
  const { id, company_name, position, status, closed_reason, next_schedule } = application;
  const closed = status === "closed";
  const draggable = !closed && !disabled;

  return (
    <article
      aria-label={company_name}
      data-card={id}
      draggable={draggable}
      onDragStart={(event) => {
        // Firefox は、データを入れないとドラッグが始まらない。
        event.dataTransfer.setData("text/plain", company_name);
        onDragStart();
      }}
      onDragEnd={onDragEnd}
      className={cn(
        "border border-l-4 bg-card px-2.5 py-2 wrap-anywhere",
        COLORS[status],
        draggable && "cursor-grab",
        moving && "opacity-50",
      )}
    >
      {/* リンクは単独でもドラッグできてしまうため、カードごと動くよう止める。 */}
      <Link
        href={`/applications/${id}`}
        draggable={false}
        className="font-bold text-primary hover:underline"
      >
        {company_name}
      </Link>
      <p>{position}</p>
      <p>{salaryRange(application.salary_min, application.salary_max)}</p>
      {closed_reason && <p>{closedReasonLabel(closed_reason, application.reached_status)}</p>}
      {next_schedule && (
        <p>
          {dateTime(next_schedule.scheduled_at)} {next_schedule.title}
        </p>
      )}
      {!closed && <MoveMenu application={application} disabled={disabled} onMove={onMove} />}
    </article>
  );
}
