import type {
  ClosedReason, EmploymentType, JobPosting, ReminderKind, ScheduleType, StageResult, Status, WorkStyle,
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

/** 求人ページから読み取る項目 */
export const POSTING_LABELS: Record<keyof JobPosting, string> = {
  company_name: "会社名",
  position: "職種",
  employee_count: "従業員数",
  salary_min: "年収の下限",
  salary_max: "年収の上限",
  location: "勤務地",
  work_style: "働き方",
  employment_type: "雇用形態",
  annual_holidays: "年間休日",
  overtime_hours: "平均残業時間",
  tech_stack: "使用技術",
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
