import { STATUS_LABELS } from "@/lib/labels";
import type { Status } from "@/lib/types";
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
    <span className={cn("inline-block rounded-xs px-2 text-xs", COLORS[status])}>
      {STATUS_LABELS[status]}
    </span>
  );
}
