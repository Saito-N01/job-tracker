import type { Application } from "@/lib/types";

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
