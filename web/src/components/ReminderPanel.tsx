import { useRef } from "react";
import { Button } from "@/components/ui/button";
import { api, type ApiError } from "@/lib/api";
import { dateTime } from "@/lib/format";
import { REMINDER_LABELS } from "@/lib/labels";
import type { Reminder } from "@/lib/types";
import { useChange } from "@/lib/useSubmit";
import { ErrorMessage } from "./ErrorMessage";
import { GuardedLink } from "./GuardedLink";

/** 続けて押したとみなす間隔(ミリ秒)。 */
const REPEAT_CLICK_MS = 500;

interface Props {
  reminders?: Reminder[];
  error?: ApiError;
  onReload: () => Promise<void>;
  onLeave: () => void;
}

export function ReminderPanel({ reminders, error, onReload, onLeave }: Props) {
  const read = useChange(onReload);
  const lastRead = useRef(-Infinity);

  function markAsRead(id: number, clickedAt: number) {
    // 既読にすると次の通知が同じ場所に上がってくる。続けて押した2回目で、それまで既読にしない。
    if (clickedAt - lastRead.current < REPEAT_CLICK_MS) return;
    lastRead.current = clickedAt;
    void read.change(() => api(`/reminders/${id}/read`, { method: "POST" }));
  }

  return (
    <section aria-label="通知" className="grid gap-2 border-b bg-card px-5 py-2">
      <ErrorMessage error={error} onRetry={onReload} />
      <ErrorMessage error={read.error} />
      {!reminders && !error && <p role="status">読み込んでいます…</p>}
      {reminders?.length === 0 && <p>未読の通知はありません。</p>}
      {reminders && reminders.length > 0 && (
        <ul className="max-h-80 divide-y overflow-y-auto">
          {reminders.map((reminder) => (
            <li
              key={reminder.id}
              className="flex flex-wrap items-center gap-x-3.5 gap-y-1 py-2"
            >
              <GuardedLink
                href={`/applications/${reminder.application_id}`}
                onClick={onLeave}
                className="font-bold text-primary hover:underline"
              >
                {reminder.company_name}
              </GuardedLink>
              <p>
                {REMINDER_LABELS[reminder.kind]}: {dateTime(reminder.target_at)}{" "}
                {reminder.schedule_title}
              </p>
              <Button
                variant="outline"
                size="sm"
                disabled={read.pending}
                onClick={(event) => markAsRead(reminder.id, event.timeStamp)}
              >
                既読にする
              </Button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
