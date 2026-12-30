import type {
  ClosedReason, EmploymentType, ReminderKind, ScheduleType, StageResult, Status, WorkStyle,
} from "./types";

export const REMINDER_LABELS: Record<ReminderKind, string> = {
  three_days: "3日前",
  today: "当日",
};

export const STATUS_LABELS: Record<Status, string> = {
  considering: "検討中",
  screening: "書類選考",
  interviewing: "面接",
  offered: "内定",
  closed: "終了",
};

export const WORK_STYLE_LABELS: Record<WorkStyle, string> = {
  onsite: "出社",
  hybrid: "ハイブリッド",
  remote: "フルリモート",
};

export const EMPLOYMENT_TYPE_LABELS: Record<EmploymentType, string> = {
  full_time: "正社員",
  contract: "契約社員",
  dispatch: "派遣社員",
  other: "その他",
};

export const CLOSED_REASON_LABELS: Record<ClosedReason, string> = {
  rejected: "不合格",
  withdrawn: "選考辞退",
  declined: "内定辞退",
};

export const SCHEDULE_TYPE_LABELS: Record<ScheduleType, string> = {
  casual: "カジュアル面談",
  interview: "面接",
  test: "試験・検査",
  deadline: "期限",
  other: "その他",
};

export const STAGE_RESULT_LABELS: Record<StageResult, string> = {
  passed: "通過",
  failed: "不通過",
  pending: "結果待ち",
  excluded: "対象外",
};
