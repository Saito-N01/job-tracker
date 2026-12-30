import { vi } from "vitest";

type Reply = { status?: number; body?: unknown } | Error;
type Route = Reply | (() => Reply);

let unexpectedCalls: string[] = [];

/** 決めていない通信の記録を返し、空に戻す。 */
export function takeUnexpectedCalls(): string[] {
  const calls = unexpectedCalls;
  unexpectedCalls = [];
  return calls;
}

/**
 * fetch を差し替える。キーは "GET /api/user" の形。決めていない通信が起きたテストは失敗する。
 * routes は後から書き換えられるので、途中で応答を変えられる。
 */
export function mockApi(routes: Record<string, Route>) {
  const all: Record<string, Route> = {
    "GET /sanctum/csrf-cookie": () => {
      document.cookie = "XSRF-TOKEN=abc%3D; path=/";
      return { status: 204 };
    },
    ...routes,
  };
  const fetchMock = vi.fn(async (path: string, init: RequestInit = {}) => {
    const key = `${init.method ?? "GET"} ${path}`;
    if (!(key in all)) {
      // ここで投げても api が「通信できない」に変えてしまうため、記録して最後に確かめる。
      unexpectedCalls.push(key);
      throw new Error(`テストで決めていない通信: ${key}`);
    }
    const route = all[key];
    const reply = typeof route === "function" ? route() : route;
    if (reply instanceof Error) throw reply;
    const status = reply.status ?? 200;
    return new Response(status === 204 ? null : JSON.stringify(reply.body), {
      status,
    });
  });
  vi.stubGlobal("fetch", fetchMock);

  return {
    routes: all,
    calls: (key: string) =>
      fetchMock.mock.calls.filter(
        ([path, init]) => `${init?.method ?? "GET"} ${path}` === key,
      ),
  };
}
