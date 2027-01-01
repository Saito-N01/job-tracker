import type { JobPosting } from "@/lib/types";

/** 何も見つからなかった読み取り結果。必要な項目だけ上書きする。 */
export function jobPosting(values: Partial<JobPosting> = {}): JobPosting {
  return {
    company_name: null, position: null, employee_count: null, salary_min: null, salary_max: null,
    location: null, work_style: null, employment_type: null, annual_holidays: null,
    overtime_hours: null, tech_stack: null, ...values,
  };
}
