"use client";

import Link from "next/link";
import type { SubmitEvent } from "react";
import { ErrorMessage } from "@/components/ErrorMessage";
import { Field } from "@/components/Field";
import { Button } from "@/components/ui/button";
import { api } from "@/lib/api";
import { goTo } from "@/lib/navigate";
import { useApi } from "@/lib/useApi";
import { useSubmit } from "@/lib/useSubmit";

export default function RegisterPage() {
  const config = useApi<{ registration_enabled: boolean }>("/config");
  const { pending, error, submit } = useSubmit();

  function onSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const body = Object.fromEntries(new FormData(event.currentTarget));
    void submit(async () => {
      await api("/register", { method: "POST", body });
      goTo("/");
    });
  }

  return (
    <main className="mx-auto grid max-w-105 gap-2.5 px-5 py-11">
      <h1 className="text-lg font-bold">新規登録</h1>
      {!config.data && <ErrorMessage error={config.error} onRetry={config.reload} />}
      {config.data?.registration_enabled === false && (
        <p>現在、新規登録は受け付けていません。</p>
      )}
      {config.data?.registration_enabled && (
        <form onSubmit={onSubmit} noValidate className="grid gap-2.5">
          <Field label="名前" name="name" autoComplete="name" errors={error?.errors.name} />
          <Field
            label="メールアドレス"
            name="email"
            type="email"
            autoComplete="username"
            errors={error?.errors.email}
          />
          <Field
            label="パスワード"
            name="password"
            type="password"
            autoComplete="new-password"
            hint="8〜50文字。半角の英数字と記号が使えます。"
            errors={error?.errors.password}
          />
          <ErrorMessage error={error} />
          <Button type="submit" disabled={pending}>
            登録する
          </Button>
        </form>
      )}
      <Link href="/login" className="justify-self-start text-primary hover:underline">
        ログイン画面に戻る
      </Link>
    </main>
  );
}
