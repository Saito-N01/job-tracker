import { useCallback, useState } from "react";
import { ApiError } from "./api";

/** 送信中と失敗の状態を持つ。送信中は二度押しできないよう、ボタンを pending で無効にする。 */
export function useSubmit() {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<ApiError>();

  async function submit(action: () => Promise<void>): Promise<void> {
    setPending(true);
    setError(undefined);
    try {
      await action();
    } catch (e) {
      if (!(e instanceof ApiError)) throw e;
      setError(e);
    } finally {
      setPending(false);
    }
  }

  const clearError = useCallback(() => setError(undefined), []);

  return { pending, error, submit, clearError };
}

/**
 * 変更を送り、成功したら onReload で取り直す。
 * 画面が古くて断られたとき(404・409)も取り直し、理由と最新の内容を一緒に見せる。
 */
export function useChange(onReload: () => Promise<void>) {
  const { submit, ...rest } = useSubmit();

  const change = (action: () => Promise<unknown>) =>
    submit(async () => {
      try {
        await action();
      } catch (error) {
        if (error instanceof ApiError && [404, 409].includes(error.status)) await onReload();
        throw error;
      }
      await onReload();
    });

  return { ...rest, change };
}
