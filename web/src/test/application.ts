import type { Application, ApplicationDetail, Schedule } from "@/lib/types";

/** 任意項目がすべて空の応募。必要な項目だけ上書きして使う。 */
export function application(overrides: Partial<Application> = {}): Application {
  return {
    id: 1,
    company_name: "青空システム",
    position: "エンジニア",
    job_url: null,
    source: null,
    employee_count: null,
    salary_min: null,
    salary_max: null,
    location: null,
    work_style: null,
    employment_type: null,
    annual_holidays: null,
    overtime_hours: null,
    tech_stack: null,
    interest_level: null,
    pros: null,
    cons: null,
    memo: null,
    status: "screening",
    closed_reason: null,
    reached_status: "screening",
    latest_history_id: 1,
    next_schedule: null,
    created_at: "2027-01-01T00:00:00.000000Z",
    updated_at: "2027-01-01T00:00:00.000000Z",
    ...overrides,
  };
}

export function schedule(overrides: Partial<Schedule> = {}): Schedule {
  return {
    id: 5,
    application_id: 8,
    type: "interview",
    title: "一次面接",
    scheduled_at: "2027-01-08T01:00:00.000000Z",
    done_at: null,
    review_memo: null,
    ...overrides,
  };
}

/** 検討中で登録し、書類選考に進めた応募の詳細。 */
export function applicationDetail(overrides: Partial<ApplicationDetail> = {}): ApplicationDetail {
  const base = { closed_reason: null, reverted_at: null };
  return {
    ...application({ id: 8, latest_history_id: 21 }),
    histories: [
      { ...base, id: 20, from_status: null, to_status: "considering", changed_at: "2027-01-01T00:00:00Z" },
      { ...base, id: 21, from_status: "considering", to_status: "screening", changed_at: "2027-01-02T00:00:00Z" },
    ],
    schedules: [],
    ...overrides,
  };
}
