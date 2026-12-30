import { useEffect, useRef } from "react";
import type { ApiError } from "./api";

/** 変えた項目だけにする。別のタブで変えた、ほかの項目を古い内容で上書きしない。 */
export function changedOnly(values: Record<string, unknown>, initial: object): Record<string, unknown> {
  const before = initial as Record<string, unknown>;
  return Object.fromEntries(Object.entries(values).filter(([name, value]) => value !== before[name]));
}

/** 送信に失敗したら、最初の誤りの入力欄に移る。返す ref を form に付ける。 */
export function useFocusFirstError(error?: ApiError) {
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (error) ref.current?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus();
  }, [error]);
  return ref;
}
