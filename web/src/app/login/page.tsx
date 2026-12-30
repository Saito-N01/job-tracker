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

export default function LoginPage() {
  const config = useApi<{ registration_enabled: boolean }>("/config");
  const demo = useSubmit();
  const login = useSubmit();
  const pending = demo.pending || login.pending;

  function startDemo() {
    void demo.submit(async () => {
      await api("/demo-login", { method: "POST" });
      goTo("/");
    });
  }

  function onSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const body = Object.fromEntries(new FormData(event.currentTarget));
    void login.submit(async () => {
      await api("/login", { method: "POST", body });
      goTo("/");
    });
  }

  return (
    <main className="mx-auto grid max-w-105 gap-2.5 px-5 py-11">
      <h1 className="text-lg font-bold">応募の管理</h1>
      <p>応募先の選考状況と求人の条件を、1か所で比べて管理します。</p>
      <Button className="h-11" disabled={pending} onClick={startDemo}>
        登録せずにデモを試す
      </Button>
      <ErrorMessage error={demo.error} />
      <p className="text-xs text-muted-foreground">
        架空のデータが入った専用の環境を作ります。24時間で削除されます。実際の個人情報は入力しないでください。
      </p>

      {/* 入力の確認はサーバーに任せ、同じ場所に日本語でエラーを出す */}
      <form onSubmit={onSubmit} noValidate className="mt-2 grid gap-2.5 border-t pt-4">
        <Field
          label="メールアドレス"
          name="email"
          type="email"
          autoComplete="username"
          errors={login.error?.errors.email}
        />
        <Field
          label="パスワード"
          name="password"
          type="password"
          autoComplete="current-password"
          errors={login.error?.errors.password}
        />
        <ErrorMessage error={login.error} />
        <Button type="submit" variant="outline" disabled={pending}>
          ログイン
        </Button>
      </form>
      {config.data?.registration_enabled && (
        <Link href="/register" className="justify-self-start text-primary hover:underline">
          新規登録
        </Link>
      )}
    </main>
  );
}
