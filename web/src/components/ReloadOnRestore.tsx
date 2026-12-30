"use client";

import { useEffect } from "react";

/**
 * ブラウザの「戻る」で、保存されていた画面がそのまま復元されたら読み込み直す。
 * ログアウトした後に、前の人の内容が見えないようにするため。
 */
export function ReloadOnRestore() {
  useEffect(() => {
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) window.location.reload();
    };
    window.addEventListener("pageshow", onPageShow);
    return () => window.removeEventListener("pageshow", onPageShow);
  }, []);

  return null;
}
