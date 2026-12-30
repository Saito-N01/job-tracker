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
