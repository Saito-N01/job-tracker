import { act, renderHook, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { mockApi } from "@/test/mockApi";
import { useApi } from "./useApi";

describe("useApi", () => {
  it("読み込み、タブに戻ったときと、キーが変わったときに取り直す", async () => {
    let n = 0;
    const { calls } = mockApi({ "GET /api/a": () => ({ body: ++n }) });
    const { result, rerender } = renderHook(({ key }) => useApi<number>("/a", key), {
      initialProps: { key: "x" },
    });

    expect(result.current.data).toBeUndefined();
    await waitFor(() => expect(result.current.data).toBe(1));

    act(() => void document.dispatchEvent(new Event("visibilitychange")));
    await waitFor(() => expect(result.current.data).toBe(2));

    rerender({ key: "y" });
    await waitFor(() => expect(result.current.data).toBe(3));
    expect(calls("GET /api/a")).toHaveLength(3);
  });

  it("取り直しに失敗しても前の内容を残し、成功すればエラーを消す", async () => {
    const { routes } = mockApi({ "GET /api/a": { body: "前" } });
    const { result } = renderHook(() => useApi<string>("/a"));
    await waitFor(() => expect(result.current.data).toBe("前"));

    routes["GET /api/a"] = new TypeError();
    await act(() => result.current.reload());
    expect(result.current).toMatchObject({ data: "前", error: { status: 0 } });

    routes["GET /api/a"] = { body: "後" };
    await act(() => result.current.reload());
    expect(result.current.data).toBe("後");
    expect(result.current.error).toBeUndefined();
  });

  it("遅れて届いた古い応答で、新しい内容を上書きしない", async () => {
    const waiting: ((body: string) => void)[] = [];
    vi.stubGlobal("fetch", () =>
      new Promise<Response>((resolve) =>
        waiting.push((body) => resolve(new Response(JSON.stringify(body)))),
      ),
    );
    const { result, rerender } = renderHook(({ path }) => useApi<string>(path), {
      initialProps: { path: "/a" },
    });
    rerender({ path: "/b" });

    await act(async () => waiting[1]("b"));
    await act(async () => waiting[0]("a"));

    expect(result.current.data).toBe("b");
    rerender({ path: "/c" });
    expect(result.current.data).toBeUndefined();
  });
});
