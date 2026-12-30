"use client";

import { usePathname } from "next/navigation";
import { useId, useState } from "react";
import { api } from "@/lib/api";
import { goTo } from "@/lib/navigate";
import type { Reminder, User } from "@/lib/types";
import { confirmLeave } from "@/lib/unsaved";
import { useApi } from "@/lib/useApi";
import { useSubmit } from "@/lib/useSubmit";
import { cn } from "@/lib/utils";
import { ErrorMessage } from "./ErrorMessage";
import { GuardedLink } from "./GuardedLink";
import { ReminderPanel } from "./ReminderPanel";

const LINKS = [
  { href: "/", label: "ホーム" },
  { href: "/applications", label: "応募先" },
  { href: "/applications/board", label: "かんばん" },
  { href: "/stats", label: "集計" },
];

/** 詳細や編集の画面(/applications/3 など)では「応募先」を選択中にする。 */
function currentHref(pathname: string): string | undefined {
  return LINKS.map((link) => link.href)
    .filter((href) => pathname === href || (href !== "/" && pathname.startsWith(`${href}/`)))
    .sort((a, b) => b.length - a.length)[0];
}

const ITEM = "border-b-3 border-transparent py-2.5 hover:border-nav-on/50";

interface Props {
  user: User;
  /** 変わったら通知を取り直す */
  remindersVersion: number;
}

export function Header({ user, remindersVersion }: Props) {
  const pathname = usePathname();
  // 画面を移るたびと、予定を変えたときに、未読件数を取り直す。
  const reminders = useApi<{ data: Reminder[]; unread_count: number }>(
    "/reminders",
    `${pathname} ${remindersVersion}`,
  );
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const logout = useSubmit();
  const unread = reminders.data?.unread_count ?? 0;
  const current = currentHref(pathname);
  const close = () => setOpen(false);

  return (
    <>
      <header className="flex flex-wrap items-stretch gap-x-7 bg-nav px-5 text-white">
        <nav aria-label="メイン" className="flex gap-x-7 whitespace-nowrap">
          {LINKS.map(({ href, label }) => (
            <GuardedLink
              key={href}
              href={href}
              onClick={close}
              aria-current={href === current ? "page" : undefined}
              className={cn(ITEM, href === current && "border-nav-on")}
            >
              {label}
            </GuardedLink>
          ))}
        </nav>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={panelId}
          aria-label={unread > 0 ? `通知 未読${unread}件` : "通知"}
          onClick={() => setOpen(!open)}
          className={ITEM}
        >
          通知
          {unread > 0 && (
            <span className="ml-1.5 rounded-xs bg-nav-on px-1.5 font-bold text-nav">{unread}</span>
          )}
        </button>
        <div className="ml-auto flex items-center gap-x-4">
          <span className="max-w-40 truncate text-white/70">{user.name}</span>
          <button
            type="button"
            disabled={logout.pending}
            onClick={() => {
              if (!confirmLeave()) return;
              void logout.submit(async () => {
                await api("/logout", { method: "POST" });
                goTo("/login");
              });
            }}
            className={cn(ITEM, "disabled:opacity-50")}
          >
            ログアウト
          </button>
        </div>
      </header>
      {logout.error && (
        <div className="border-b bg-card px-5 py-2">
          <ErrorMessage error={logout.error} />
        </div>
      )}
      <div id={panelId} hidden={!open}>
        {open && (
          <ReminderPanel
            reminders={reminders.data?.data}
            error={reminders.error}
            onReload={reminders.reload}
            onLeave={close}
          />
        )}
      </div>
    </>
  );
}
