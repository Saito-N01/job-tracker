"use client";

import { useEffect, useRef, useState, type SubmitEvent } from "react";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import { EMPLOYMENT_TYPE_LABELS, STATUS_LABELS, WORK_STYLE_LABELS } from "@/lib/labels";
import type { Application } from "@/lib/types";
import { useSubmit } from "@/lib/useSubmit";
import { ErrorMessage } from "./ErrorMessage";
import { Field, NumberField, SelectField, TextareaField } from "./Field";

const NUMBER_FIELDS = [
  "employee_count", "salary_min", "salary_max", "annual_holidays", "overtime_hours", "interest_level",
] as const;
const DETAIL_FIELDS = [
  ...NUMBER_FIELDS, "location", "work_style", "employment_type", "tech_stack", "pros", "cons", "memo",
] as const;

const INITIAL_STATUSES = { considering: STATUS_LABELS.considering, screening: STATUS_LABELS.screening };
const INTEREST_LEVELS = { 1: "1", 2: "2", 3: "3", 4: "4", 5: "5" };

/**
 * 空欄は null。全角の数字と、3桁ごとの桁区切りは読み替える。
 * それ以外は、打ち間違いを別の数にしないよう、そのまま送ってサーバーに断ってもらう。
 */
function toNumber(text: string): number | string | null {
  const value = text.normalize("NFKC").trim();
  if (value === "") return null;
  return /^(\d+|\d{1,3}(,\d{3})+)$/.test(value) ? Number(value.replaceAll(",", "")) : text;
}

function readForm(form: HTMLFormElement): Record<string, unknown> {
  const isNumber = (name: string) => (NUMBER_FIELDS as readonly string[]).includes(name);
  return Object.fromEntries(
    [...new FormData(form)].map(([name, value]) => [
      name,
      isNumber(name) ? toNumber(String(value)) : value || null,
    ]),
  );
}

interface Props {
  /** 編集する応募。なければ新規登録 */
  initial?: Application;
  onSaved: (application: Application) => void;
}

export function ApplicationForm({ initial: given, onSaved }: Props) {
  // 開いた時点の内容で固定する。入力中に取り直しても、入力を上書きしない。
  const [initial] = useState(given);
  const [detailsOpen, setDetailsOpen] = useState(
    () => initial !== undefined && DETAIL_FIELDS.some((name) => initial[name] !== null),
  );
  const { pending, error, submit } = useSubmit();
  const formRef = useRef<HTMLFormElement>(null);

  // 閉じた中のエラーは見えず、入力欄にも移れないため、開いてから最初の誤りに移る。
  const [shownError, setShownError] = useState(error);
  if (error !== shownError) {
    setShownError(error);
    if (error && DETAIL_FIELDS.some((name) => error.errors[name])) setDetailsOpen(true);
  }
  useEffect(() => {
    if (error) formRef.current?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus();
  }, [error]);

  function onSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = readForm(event.currentTarget);
    void submit(async () => {
      const { data } = initial
        ? await api<{ data: Application }>(`/applications/${initial.id}`, {
            method: "PATCH",
            body: changedOnly(values, initial),
          })
        : await api<{ data: Application }>("/applications", { method: "POST", body: values });
      onSaved(data);
    });
  }

  /** 入力欄に共通の値。name から、今の内容とエラーを引く。 */
  const bind = (name: Exclude<keyof Application, "next_schedule">) => ({
    name,
    defaultValue: initial?.[name]?.toString(),
    errors: error?.errors[name],
  });

  return (
    <form ref={formRef} onSubmit={onSubmit} noValidate className="grid max-w-190 gap-3">
      <fieldset className="grid gap-3 border bg-card p-3.5 md:grid-cols-2">
        <legend className="px-1.5 font-bold">基本情報</legend>
        <Field label="会社名" required maxLength={100} {...bind("company_name")} />
        <Field label="職種" required maxLength={100} {...bind("position")} />
        {!initial && <SelectField label="状態" options={INITIAL_STATUSES} {...bind("status")} />}
        <Field label="応募経路" maxLength={50} {...bind("source")} />
        <Field
          label="求人のURL"
          type="url"
          maxLength={2000}
          placeholder="https://"
          {...bind("job_url")}
        />
      </fieldset>
      <details open={detailsOpen} onToggle={(event) => setDetailsOpen(event.currentTarget.open)}>
        <summary className="mb-2 cursor-pointer font-bold">求人の詳細（任意）</summary>
        <div className="grid gap-3 border bg-card p-3.5 md:grid-cols-2">
          <NumberField label="従業員数（名）" {...bind("employee_count")} />
          <Field label="勤務地" maxLength={100} {...bind("location")} />
          <NumberField label="年収の下限（万円）" {...bind("salary_min")} />
          <NumberField label="年収の上限（万円）" {...bind("salary_max")} />
          <SelectField label="働き方" options={WORK_STYLE_LABELS} emptyLabel="未選択" {...bind("work_style")} />
          <SelectField label="雇用形態" options={EMPLOYMENT_TYPE_LABELS} emptyLabel="未選択" {...bind("employment_type")} />
          <NumberField label="年間休日（日）" {...bind("annual_holidays")} />
          <NumberField label="平均残業時間（時間/月）" {...bind("overtime_hours")} />
          <SelectField label="志望度" options={INTEREST_LEVELS} emptyLabel="未選択" {...bind("interest_level")} />
          <TextareaField label="使用技術" maxLength={5000} {...bind("tech_stack")} />
          <TextareaField label="良い点" maxLength={5000} {...bind("pros")} />
          <TextareaField label="気になる点" maxLength={5000} {...bind("cons")} />
          <TextareaField label="メモ" maxLength={5000} {...bind("memo")} />
        </div>
      </details>
      <ErrorMessage error={error} />
      <Button type="submit" disabled={pending} className="justify-self-start px-4">
        {initial ? "保存する" : "登録する"}
      </Button>
    </form>
  );
}

/** 変えた項目だけにする。別のタブで変えた、ほかの項目を古い内容で上書きしない。 */
function changedOnly(values: Record<string, unknown>, initial: Application) {
  return Object.fromEntries(
    Object.entries(values).filter(([name, value]) => value !== initial[name as keyof Application]),
  );
}
