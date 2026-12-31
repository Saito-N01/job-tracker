"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { api } from "@/lib/api";
import { dateTimeWithYear } from "@/lib/format";
import { useApi } from "@/lib/useApi";
import { useChange } from "@/lib/useSubmit";
import { ConfirmButton } from "./ConfirmButton";
import { ErrorMessage } from "./ErrorMessage";

const PATH = "/calendar-feed";
const WARNING =
  "登録済みのカレンダーは更新されなくなります。すでに読み込まれた予定は、カレンダー側で削除してください。";

interface Issued {
  url: string;
  created_at: string;
}

/** カレンダーに登録するURLの発行、作り直し、停止。 */
export function CalendarFeed() {
  const { data, error, reload } = useApi<{ created_at: string | null }>(PATH);
  const { pending, error: changeError, change } = useChange(reload);
  const [issued, setIssued] = useState<Issued>();
  const visible = useRef(false);

  // Next.js は移る前の画面を隠して残す。戻ったときにURLがまた見えないよう、離れるときに消す。
  // カレンダーのタブへ行くだけなら動かないので、登録の途中では消えない。
  useLayoutEffect(() => {
    visible.current = true;
    return () => {
      visible.current = false;
      setIssued(undefined);
    };
  }, []);

  const issue = () =>
    change(async () => {
      const result = await api<Issued>(PATH, { method: "POST" });
      // 応答を待つ間に別の画面へ移っていたら、残さない。
      if (visible.current) setIssued(result);
    });

  const stop = () =>
    change(async () => {
      await api(PATH, { method: "DELETE" });
      setIssued(undefined);
    });

  // 別のタブで作り直したか止めたら、このURLはもう使えない。取り直しの途中と失敗では判断しない。
  const usable = issued && (pending || error || issued.created_at === data?.created_at);
  const createdAt = data?.created_at;

  return (
    <div className="grid max-w-2xl justify-items-start gap-4">
      <div>
        <h1 className="mb-1 text-lg font-bold">カレンダー連携</h1>
        <p>登録した予定を、GoogleカレンダーやAppleのカレンダーに表示できます。</p>
      </div>
      <ErrorMessage error={error} onRetry={reload} />
      <ErrorMessage error={changeError} />
      {!data && !error && <p role="status">読み込んでいます…</p>}
      {usable && <IssuedUrl key={issued.url} url={issued.url} />}
      {data && (
        <>
          {createdAt && (
            <div>
              <p>
                <b>連携中</b>(<time dateTime={createdAt}>{dateTimeWithYear(createdAt)}</time> に発行)
              </p>
              {!usable && (
                <p>URLは、安全のためもう一度表示できません。分からなくなったら作り直してください。</p>
              )}
            </div>
          )}
          <SharedItems />
          {createdAt ? (
            <div className="flex flex-wrap gap-2">
              {/* 作り直すと確認の表示が閉じるよう、発行日時ごとに別のボタンにする。 */}
              <ConfirmButton
                key={createdAt}
                message={WARNING}
                confirmLabel="作り直す"
                pending={pending}
                onConfirm={issue}
              >
                URLを作り直す
              </ConfirmButton>
              <ConfirmButton message={WARNING} confirmLabel="止める" pending={pending} onConfirm={stop}>
                連携を止める
              </ConfirmButton>
            </div>
          ) : (
            <Button disabled={pending} onClick={issue}>
              URLを発行
            </Button>
          )}
        </>
      )}
    </div>
  );
}

function SharedItems() {
  return (
    <dl className="grid gap-x-4 border bg-card px-3.5 py-2 sm:grid-cols-[auto_1fr] [&_dt]:font-bold">
      <dt>カレンダーに渡す内容</dt>
      <dd>会社名、予定の名前、種類、日時、応募先の詳細画面へのリンク</dd>
      <dt>渡さない内容</dt>
      <dd>メモ、振り返り、年収などの求人情報</dd>
    </dl>
  );
}

/** 発行した直後だけ見せるURL。 */
function IssuedUrl({ url }: { url: string }) {
  const input = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState("");

  async function copy() {
    try {
      // 使えないブラウザでは clipboard がなく、ここで失敗する。
      await navigator.clipboard.writeText(url);
      setMessage("コピーしました。");
    } catch {
      input.current?.select();
      setMessage("コピーできませんでした。URLを選んでコピーしてください。");
    }
  }

  return (
    <section className="grid w-full gap-3 border-l-4 border-primary bg-card px-4 py-3">
      <div>
        <div className="flex gap-2">
          <Input ref={input} readOnly value={url} aria-label="カレンダー用のURL" />
          <Button onClick={copy}>コピー</Button>
        </div>
        <p role="status">{message}</p>
      </div>
      <p>
        <b>このURLは、今だけ表示されます。</b>
        URLを知っている人は、誰でも予定を見られます。人に教えないでください。
      </p>
      <div>
        <h2 className="font-bold">登録のしかた</h2>
        <ul className="list-disc pl-5">
          <li>Google(パソコン): 「他のカレンダー」の横の + →「URL で追加」</li>
          <li>Mac のカレンダー: 「ファイル」→「新規照会カレンダー」</li>
        </ul>
        <p className="mt-1">変更が反映されるまで、1日以上かかることがあります。</p>
      </div>
    </section>
  );
}
