import { useState, type SubmitEvent } from "react";
import { Button } from "@/components/ui/button";
import type { ApiError } from "@/lib/api";
import { changedOnly, useFocusFirstError } from "@/lib/form";
import { fromJapanInput, toJapanInput } from "@/lib/format";
import { SCHEDULE_TYPE_LABELS } from "@/lib/labels";
import type { Schedule } from "@/lib/types";
import { useUnsavedWarning } from "@/lib/unsaved";
import { Field, SelectField, TextareaField } from "./Field";

interface Props {
  /** 編集する予定。なければ追加 */
  initial?: Schedule;
  pending: boolean;
  error?: ApiError;
  onSubmit: (values: Record<string, unknown>) => void;
  onCancel: () => void;
}

export function ScheduleForm({ initial: given, pending, error, onSubmit, onCancel }: Props) {
  // 開いた時点の内容で固定する。入力中に取り直しても、比べる元を変えない。
  const [initial] = useState(given);
  const startsAt = initial && toJapanInput(initial.scheduled_at);
  const markUnsaved = useUnsavedWarning();
  const formRef = useFocusFirstError(error);

  function submit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const values = {
      type: form.get("type"),
      title: form.get("title") || null,
      scheduled_at: fromJapanInput(String(form.get("scheduled_at"))),
      review_memo: form.get("review_memo") || null,
    };
    onSubmit(
      initial && startsAt
        ? changedOnly(values, { ...initial, scheduled_at: fromJapanInput(startsAt) })
        : values,
    );
  }

  return (
    <form
      ref={formRef}
      onSubmit={submit}
      onChange={markUnsaved}
      noValidate
      className="grid gap-3 py-2 md:grid-cols-2"
    >
      <SelectField
        label="種類"
        name="type"
        options={SCHEDULE_TYPE_LABELS}
        defaultValue={initial?.type ?? "interview"}
        errors={error?.errors.type}
      />
      <Field
        label="日時"
        name="scheduled_at"
        type="datetime-local"
        required
        min="2000-01-01T00:00"
        max="2037-12-31T23:59"
        defaultValue={startsAt}
        errors={error?.errors.scheduled_at}
      />
      <Field
        label="予定名"
        name="title"
        required
        maxLength={100}
        defaultValue={initial?.title}
        errors={error?.errors.title}
      />
      <TextareaField
        label="振り返りメモ"
        name="review_memo"
        maxLength={5000}
        placeholder="聞かれたこと、うまく答えられなかったこと"
        defaultValue={initial?.review_memo ?? undefined}
        errors={error?.errors.review_memo}
      />
      <div className="flex gap-2">
        <Button type="submit" disabled={pending}>
          {initial ? "保存する" : "追加する"}
        </Button>
        <Button variant="outline" disabled={pending} onClick={onCancel}>
          やめる
        </Button>
      </div>
    </form>
  );
}
