import { CLOSED_REASON_LABELS, STATUS_LABELS } from "./labels";
import type { ClosedReason, Status } from "./types";

export interface Move {
  to: Status;
  /** 終了するときだけ値がある */
  reason?: ClosedReason;
  label: string;
}

/** 設計書7節の表。ボタンを出すためのもので、変更してよいかは API が判定する。 */
const RULES: Record<Status, { next: Status[]; reasons: ClosedReason[] }> = {
  considering: { next: ["screening", "interviewing", "offered"], reasons: ["withdrawn"] },
  screening: { next: ["interviewing", "offered"], reasons: ["rejected", "withdrawn"] },
  interviewing: { next: ["offered"], reasons: ["rejected", "withdrawn"] },
  offered: { next: [], reasons: ["declined"] },
  closed: { next: [], reasons: [] },
};

export function allowedMoves(status: Status): Move[] {
  const { next, reasons } = RULES[status];
  return [
    ...next.map((to) => ({ to, label: `${STATUS_LABELS[to]}へ進める` })),
    ...reasons.map((reason) => ({
      to: "closed" as const,
      reason,
      label: `${closedReasonLabel(reason, status)}で終了`,
    })),
  ];
}

/** 応募する前の辞退は「応募見送り」と呼ぶ。from は終了する前の状態。 */
export function closedReasonLabel(reason: ClosedReason, from: Status | null): string {
  return reason === "withdrawn" && from === "considering"
    ? "応募見送り"
    : CLOSED_REASON_LABELS[reason];
}
