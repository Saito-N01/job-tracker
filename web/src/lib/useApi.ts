import { useCallback, useEffect, useRef, useState } from "react";
import { api, type ApiError } from "./api";

interface State<T> {
  path: string;
  data?: T;
  error?: ApiError;
}

/**
 * API から読み込む。画面を開いたとき、タブに戻ったとき、refreshKey が変わったときに取り直す。
 * 取り直しに失敗しても、前に読めた内容は残す。
 */
export function useApi<T>(path: string, refreshKey?: string) {
  const [state, setState] = useState<State<T>>({ path });
  const latest = useRef(0);

  const reload = useCallback(async () => {
    // 応答は送った順に届くとは限らないため、最後に送ったものだけを使う。
    const id = ++latest.current;
    try {
      const data = await api<T>(path);
      if (id === latest.current) setState({ path, data });
    } catch (error) {
      if (id !== latest.current) return;
      setState((previous) => ({
        path,
        data: previous.path === path ? previous.data : undefined,
        error: error as ApiError,
      }));
    }
  }, [path]);

  useEffect(() => {
    void reload();
  }, [reload, refreshKey]);

  useEffect(() => {
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") void reload();
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => document.removeEventListener("visibilitychange", onVisibilityChange);
  }, [reload]);

  // パスが変わった直後は、前のパスの内容を見せない。
  const current = state.path === path ? state : undefined;
  return { data: current?.data, error: current?.error, reload };
}
