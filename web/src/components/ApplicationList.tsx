"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-select";
import { STATUS_LABELS } from "@/lib/labels";
import type { Application } from "@/lib/types";
import { useApi } from "@/lib/useApi";
import { ApplicationTable } from "./ApplicationTable";
import { ErrorMessage } from "./ErrorMessage";

const SORT_LABELS = { updated_at: "更新が新しい順", created_at: "登録が新しい順", company_name: "会社名順" };
const DEFAULT_SORT = "updated_at";

interface Page {
  data: Application[];
  meta: { current_page: number; last_page: number; total: number };
}

interface Conditions {
  q: string;
  status: string;
  sort: string;
  page: number;
}

/** 初期値と同じ条件は書かず、URLを短く保つ。 */
function toQuery({ q, status, sort, page }: Conditions): string {
  const params = new URLSearchParams();
  if (q) params.set("q", q);
  if (status) params.set("status", status);
  if (sort !== DEFAULT_SORT) params.set("sort", sort);
  if (page !== 1) params.set("page", String(page));
  return params.size > 0 ? `?${params}` : "";
}

export function ApplicationList() {
  const router = useRouter();
  // 条件はURLだけに持つ。読み込み直しても「戻る」でも、同じ一覧になる。
  const params = useSearchParams();
  const conditions: Conditions = {
    q: params.get("q") ?? "",
    status: params.get("status") ?? "",
    sort: params.get("sort") ?? DEFAULT_SORT,
    page: Number(params.get("page") ?? 1),
  };
  const { data, error, reload } = useApi<Page>(`/applications${toQuery(conditions)}`);
  const [selected, setSelected] = useState<number[]>([]);

  const href = (changes: Partial<Conditions>) =>
    `/applications${toQuery({ ...conditions, page: 1, ...changes })}`;

  function toggle(id: number) {
    setSelected(selected.includes(id) ? selected.filter((other) => other !== id) : [...selected, id]);
  }

  return (
    <>
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <h1 className="mr-auto text-lg font-bold">応募先{data && ` ${data.meta.total}件`}</h1>
        {selected.length > 0 && (
          <Button variant="outline" onClick={() => setSelected([])}>
            選択を外す
          </Button>
        )}
        <Button
          variant="outline"
          disabled={selected.length < 2}
          onClick={() => router.push(`/applications/compare?ids=${selected.join(",")}`)}
        >
          選んだ{selected.length}件を比較
        </Button>
        <Link href="/applications/new" className={buttonVariants()}>
          応募先の追加
        </Link>
      </div>
      <Filters conditions={conditions} onChange={(changes) => router.push(href(changes))} />
      <ErrorMessage error={error} onRetry={reload} />
      {!data && !error && <p role="status">読み込んでいます…</p>}
      {data && data.data.length > 0 && (
        <ApplicationTable applications={data.data} selected={selected} onToggle={toggle} />
      )}
      {data?.data.length === 0 && (
        <p>
          {data.meta.total > 0 ? (
            <>
              このページには応募先がありません。
              <Link href={href({ page: data.meta.last_page })} className="text-primary hover:underline">
                最後のページを見る
              </Link>
            </>
          ) : conditions.q || conditions.status ? (
            "条件に合う応募先はありません。"
          ) : (
            "まだ応募先がありません。「応募先の追加」から登録してください。"
          )}
        </p>
      )}
      {data && data.meta.last_page > 1 && data.data.length > 0 && (
        <nav aria-label="ページ" className="mt-3 flex items-center justify-center gap-3">
          {conditions.page > 1 && (
            <Link href={href({ page: conditions.page - 1 })} className={buttonVariants({ variant: "outline" })}>
              前へ
            </Link>
          )}
          <span>
            {data.meta.current_page} / {data.meta.last_page}ページ
          </span>
          {conditions.page < data.meta.last_page && (
            <Link href={href({ page: conditions.page + 1 })} className={buttonVariants({ variant: "outline" })}>
              次へ
            </Link>
          )}
        </nav>
      )}
    </>
  );
}

interface FiltersProps {
  conditions: Conditions;
  onChange: (changes: Partial<Conditions>) => void;
}

function Filters({ conditions: { q, status, sort }, onChange }: FiltersProps) {
  const [text, setText] = useState(q);
  const [searched, setSearched] = useState(q);
  // 「戻る」などでURLの言葉が変わったら、入力欄も合わせる。
  if (searched !== q) {
    setSearched(q);
    setText(q);
  }

  // 検索を押さずに状態だけ変えても、入力中の言葉を捨てない。
  const change = (changes: Partial<Conditions>) => onChange({ q: text.trim(), ...changes });

  return (
    <form
      role="search"
      className="mb-3 flex flex-wrap items-end gap-3 [&_label]:grid [&_label]:gap-1 [&_label]:font-semibold"
      onSubmit={(event) => {
        event.preventDefault();
        change({});
      }}
    >
      <label>
        会社名か職種
        <Input value={text} maxLength={100} onChange={(event) => setText(event.target.value)} />
      </label>
      <Button type="submit" variant="outline">
        検索
      </Button>
      <label>
        状態
        <NativeSelect value={status} onChange={(event) => change({ status: event.target.value })}>
          <option value="">すべて</option>
          {Object.entries(STATUS_LABELS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </NativeSelect>
      </label>
      <label>
        並べ替え
        <NativeSelect value={sort} onChange={(event) => change({ sort: event.target.value })}>
          {Object.entries(SORT_LABELS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </NativeSelect>
      </label>
    </form>
  );
}
