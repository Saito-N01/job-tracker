import Link from "next/link";
import { Button } from "@/components/ui/button";
import { api, ApiError } from "@/lib/api";
import { dateTime } from "@/lib/format";
import { REMINDER_LABELS } from "@/lib/labels";
import type { Reminder } from "@/lib/types";
import { useSubmit } from "@/lib/useSubmit";
import { cn } from "@/lib/utils";
import { ErrorMessage } from "./ErrorMessage";

interface Props {
  reminders?: Reminder[];
  error?: ApiError;
  onReload: () => Promise<void>;
  onLeave: () => void;
}

export function ReminderPanel({ reminders, error, onReload, onLeave }: Props) {
  const read = useSubmit();

  async function markAsRead(id: number) {
    try {
      await api(`/reminders/${id}/read`, { method: "POST" });
    } catch (error) {
      // 別のタブで予定が消えた。理由を出し、古い一覧も新しくする。
      if (error instanceof ApiError && error.status === 404) await onReload();
      throw error;
    }
    await onReload();
  }

  return (
    <section aria-label="通知" className="grid gap-2 border-b bg-card px-5 py-2">
      <ErrorMessage error={error} onRetry={onReload} />
      <ErrorMessage error={read.error} />
      {!reminders && !error && <p role="status">読み込んでいます…</p>}
      {reminders?.length === 0 && <p>通知はありません。</p>}
      {reminders && reminders.length > 0 && (
        <ul className="max-h-80 divide-y overflow-y-auto">
          {reminders.map((reminder) => (
            <li
              key={reminder.id}
              className={cn(
                "flex flex-wrap items-center gap-x-3.5 gap-y-1 py-2",
                reminder.read_at && "text-muted-foreground",
              )}
            >
              <Link
                href={`/applications/${reminder.application_id}`}
                onClick={onLeave}
                className="font-bold text-primary hover:underline"
              >
                {reminder.company_name}
              </Link>
              <p>
                {REMINDER_LABELS[reminder.kind]}: {dateTime(reminder.target_at)}{" "}
                {reminder.schedule_title}
              </p>
              {reminder.read_at ? (
                <span>既読</span>
              ) : (
                <Button
                  variant="outline"
                  size="sm"
                  disabled={read.pending}
                  onClick={() => read.submit(() => markAsRead(reminder.id))}
                >
                  既読にする
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
