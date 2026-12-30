import { useState } from "react";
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

  return { pending, error, submit };
}
