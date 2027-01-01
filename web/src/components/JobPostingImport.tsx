"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import type { FillResult } from "@/lib/fillForm";
import { POSTING_LABELS } from "@/lib/labels";
import type { JobPosting } from "@/lib/types";
import { useApi } from "@/lib/useApi";
import { useSubmit } from "@/lib/useSubmit";
import { ErrorMessage } from "./ErrorMessage";
import { TextareaField } from "./Field";

const names = (fields: FillResult["filled"]) => fields.map((name) => POSTING_LABELS[name]).join("、");

/** 求人ページの文章を貼り付けて、AI に読み取らせる。値を入れるのは onRead に任せる。 */
export function JobPostingImport({ onRead }: { onRead: (values: JobPosting) => FillResult }) {
  const config = useApi<{ job_posting_import_enabled: boolean }>("/config");
  const [text, setText] = useState("");
  const [result, setResult] = useState<FillResult>();
  const { pending, error, submit } = useSubmit();
  const visible = useRef(false);

  // Next.js は移る前の画面を隠して残す。離れた後に届いた結果を、見えない入力欄に入れない。
  useLayoutEffect(() => {
    visible.current = true;
    return () => {
      visible.current = false;
    };
  }, []);

  // 任意の機能なので、設定を読めなくてもエラーは出さず、手での入力だけにする。
  if (!config.data?.job_posting_import_enabled) return null;

  const read = () => {
    setResult(undefined);
    void submit(async () => {
      const { data } = await api<{ data: JobPosting }>("/job-postings/extract", {
        method: "POST",
        body: { text },
      });
      if (visible.current) setResult(onRead(data));
    });
  };

  return (
    <section
      aria-labelledby="job-posting-heading"
      className="mb-4 grid max-w-190 gap-2 border bg-card p-3.5"
    >
      <h2 id="job-posting-heading" className="font-bold">
        求人ページから入力（任意）
      </h2>
      {/* maxLength は付けない。長い文章の後ろが黙って切り捨てられ、読み取れない理由が分からなくなる。 */}
      <TextareaField
        label="求人ページの文章を貼り付け"
        value={text}
        onChange={(event) => setText(event.target.value)}
        errors={error?.errors.text}
        className="max-h-60 min-h-24"
      />
      <p className="text-muted-foreground">
        文章はAI（Anthropic社）に送られます。氏名や連絡先などの個人情報は消してください。
      </p>
      <Button variant="outline" onClick={read} disabled={pending} className="justify-self-start px-4">
        {pending ? "読み取り中…" : "読み取る"}
      </Button>
      {!error?.errors.text && <ErrorMessage error={error} />}
      <div role="status" className="grid gap-1">
        {result && <ResultText {...result} />}
      </div>
    </section>
  );
}

function ResultText({ filled, missing, kept }: FillResult) {
  if (filled.length + missing.length + kept.length === 0) {
    return <p>求人の情報が見つかりませんでした。文章を確かめるか、下の欄に入力してください。</p>;
  }

  return (
    <>
      <p className="font-bold">
        {filled.length > 0
          ? `${filled.length}項目を入力しました。求人と見比べてから登録してください。`
          : "新しく入力した項目はありません。"}
      </p>
      {missing.length > 0 && <p>見つからなかった項目: {names(missing)}</p>}
      {kept.length > 0 && <p>入力済みのため変えなかった項目: {names(kept)}</p>}
    </>
  );
}
