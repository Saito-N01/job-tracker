"use client";

import { useEffect } from "react";
import { leaveWithoutAsking } from "@/lib/unsaved";

/**
 * ブラウザの「戻る」で、保存されていた画面がそのまま復元されたら読み込み直す。
 * ログアウトした後に、前の人の内容が見えないようにするため。
 */
export function ReloadOnRestore() {
  useEffect(() => {
    const onPageShow = (event: PageTransitionEvent) => {
      if (!event.persisted) return;
      leaveWithoutAsking();
      window.location.reload();
    };
    window.addEventListener("pageshow", onPageShow);
    return () => window.removeEventListener("pageshow", onPageShow);
  }, []);

  return null;
}
