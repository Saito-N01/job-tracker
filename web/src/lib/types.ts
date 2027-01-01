export type ReminderKind = "three_days" | "today";

export interface User {
  id: number;
  name: string;
  email: string;
  is_demo: boolean;
}

export interface Reminder {
  id: number;
  kind: ReminderKind;
  target_at: string;
  read_at: string | null;
  application_id: number;
  company_name: string;
  schedule_title: string;
}

/** 選考の段階。終了はどの段階からでもなるので、段階には含めない。 */
export type ReachedStatus = "considering" | "screening" | "interviewing" | "offered";
export type Status = ReachedStatus | "closed";
export type ClosedReason = "rejected" | "withdrawn" | "declined";
export type WorkStyle = "onsite" | "hybrid" | "remote";
export type EmploymentType = "full_time" | "contract" | "dispatch" | "other";
export type ScheduleType = "casual" | "interview" | "test" | "deadline" | "other";

export interface Schedule {
  id: number;
  application_id: number;
  type: ScheduleType;
  title: string;
  scheduled_at: string;
  done_at: string | null;
  review_memo: string | null;
}

export interface Application {
  id: number;
  company_name: string;
  position: string;
  job_url: string | null;
  source: string | null;
  employee_count: number | null;
  salary_min: number | null;
  salary_max: number | null;
  location: string | null;
  work_style: WorkStyle | null;
  employment_type: EmploymentType | null;
  annual_holidays: number | null;
  overtime_hours: number | null;
  tech_stack: string | null;
  interest_level: number | null;
  pros: string | null;
  cons: string | null;
  memo: string | null;
  status: Status;
  closed_reason: ClosedReason | null;
  /** 取り消した分を除き、これまでに到達した最も先の段階 */
  reached_status: ReachedStatus;
  latest_history_id: number;
  next_schedule: Schedule | null;
  created_at: string;
  updated_at: string;
}

/** 求人ページの文章から読み取った値。書かれていない項目は null */
export type JobPosting = {
  [K in
    | "company_name" | "position" | "employee_count" | "salary_min" | "salary_max" | "location"
    | "work_style" | "employment_type" | "annual_holidays" | "overtime_hours" | "tech_stack"
  ]: Application[K] | null;
};

export interface StatusHistory {
  id: number;
  /** 登録したときの履歴だけ null */
  from_status: Status | null;
  to_status: Status;
  closed_reason: ClosedReason | null;
  changed_at: string;
  reverted_at: string | null;
}

export interface ApplicationDetail extends Application {
  /** 取り消した分も含む。古い順 */
  histories: StatusHistory[];
  schedules: Schedule[];
}

export interface UpcomingSchedule extends Schedule {
  company_name: string;
  status: Status;
}

/** 書類や面接など、選考の1段階の結果 */
export type StageResult = "passed" | "failed" | "pending" | "excluded";

export interface PassRate {
  passed: number;
  failed: number;
  /** 百分率。通過も不通過もなければ null */
  rate: number | null;
}

export interface StatsRow
  extends Pick<Application, "id" | "company_name" | "status" | "closed_reason" | "reached_status"> {
  screening: StageResult;
  interviewing: StageResult;
}
