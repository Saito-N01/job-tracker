"use client";

import { Fragment, useCallback, useState, type ReactNode } from "react";
import { RefreshRemindersContext } from "@/lib/reminders";
import type { User } from "@/lib/types";
import { useApi } from "@/lib/useApi";
import { ErrorMessage } from "./ErrorMessage";
import { Header } from "./Header";

/** ログインが必要な画面の枠。利用者を確かめてから中身を出す。 */
export function AppShell({ children }: { children: ReactNode }) {
  const { data, error, reload } = useApi<{ data: User }>("/user");
  const user = data?.data;
  const [remindersVersion, setRemindersVersion] = useState(0);
  const refreshReminders = useCallback(() => setRemindersVersion((version) => version + 1), []);

  if (!user) {
    return (
      <main className="p-5">
        {/* 401 はログイン画面へ移る途中なので、エラーとして見せない */}
        {error && error.status !== 401 ? (
          <ErrorMessage error={error} onRetry={reload} />
        ) : (
          <p role="status">読み込んでいます…</p>
        )}
      </main>
    );
  }

  return (
    // 別のタブで違う人がログインし直したら、前の人のデータを残さず作り直す。
    <Fragment key={user.id}>
      <Header user={user} remindersVersion={remindersVersion} />
      {user.is_demo && (
        <p className="border-b bg-best px-5 py-1.5">
          デモ環境です。実際の個人情報は入力しないでください。データは24時間で削除されます。
        </p>
      )}
      <RefreshRemindersContext value={refreshReminders}>
        <main className="p-5">{children}</main>
      </RefreshRemindersContext>
    </Fragment>
  );
}
