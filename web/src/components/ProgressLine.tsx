import type { ClosedReason, ReachedStatus } from "@/lib/types";
import { cn } from "@/lib/utils";

const STEPS: { status: ReachedStatus; label: string }[] = [
  { status: "considering", label: "検討" },
  { status: "screening", label: "書類" },
  { status: "interviewing", label: "面接" },
  { status: "offered", label: "内定" },
];

/** 狭い欄に収めるため、辞退の種類は分けない。 */
const SHORT_REASONS: Record<ClosedReason, string> = {
  rejected: "不合格",
  withdrawn: "辞退",
  declined: "内定辞退",
};

const LOOKS = {
  done: "border-primary",
  ended: "border-ended",
  todo: "text-muted-foreground",
};

interface Props {
  reachedStatus: ReachedStatus;
  /** 終了した応募だけ値がある */
  closedReason: ClosedReason | null;
}

/** 選考の進行線。終了した応募は、到達した段階まで灰色にし、その段階の名前を理由に変える。 */
export function ProgressLine({ reachedStatus, closedReason }: Props) {
  const reached = STEPS.findIndex((step) => step.status === reachedStatus);

  return (
    <ol aria-label="選考の進み具合" className="grid grid-cols-[repeat(4,64px)] text-center text-[11px]">
      {STEPS.map(({ status, label }, index) => {
        const current = index === reached;
        const look = index > reached ? "todo" : closedReason ? "ended" : "done";
        return (
          <li
            key={status}
            aria-current={current ? "step" : undefined}
            data-look={look}
            className={cn("border-t-4 pt-0.5", LOOKS[look], current && "font-bold")}
          >
            {current && closedReason ? SHORT_REASONS[closedReason] : label}
          </li>
        );
      })}
    </ol>
  );
}
