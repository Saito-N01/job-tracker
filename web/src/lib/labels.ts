import type { EmploymentType, ReminderKind, Status, WorkStyle } from "./types";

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
