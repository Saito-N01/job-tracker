import { beforeEach, describe, expect, it, vi } from "vitest";
import { mockApi } from "@/test/mockApi";
import { api, ApiError } from "./api";
import { goTo } from "./navigate";

vi.mock("./navigate", () => ({ goTo: vi.fn() }));
beforeEach(() => vi.mocked(goTo).mockClear());

async function failure(promise: Promise<unknown>): Promise<ApiError> {
  const error = await promise.then(
    () => null,
    (e: unknown) => e,
  );
  expect(error).toBeInstanceOf(ApiError);
  return error as ApiError;
}

describe("api", () => {
  it("応答の中身を返す。204は undefined", async () => {
    mockApi({
      "GET /api/config": { body: { registration_enabled: true } },
      "POST /api/logout": { status: 204 },
    });

    expect(await api("/config")).toEqual({ registration_enabled: true });
    expect(await api("/logout", { method: "POST" })).toBeUndefined();
  });

  it("変更の通信は、CSRFトークンをCookieから読んで送る。読み取りでは取りに行かない", async () => {
    const { calls } = mockApi({
      "GET /api/user": { body: {} },
      "POST /api/login": { body: {} },
    });

    await api("/user");
    expect(calls("GET /sanctum/csrf-cookie")).toHaveLength(0);

    await api("/login", { method: "POST", body: { email: "a" } });
    await api("/login", { method: "POST", body: { email: "b" } });

    expect(calls("GET /sanctum/csrf-cookie")).toHaveLength(1);
    const init = calls("POST /api/login")[0][1]!;
    expect(init.body).toBe('{"email":"a"}');
    expect(init.headers).toMatchObject({
      "X-XSRF-TOKEN": "abc=",
      "Content-Type": "application/json",
      Accept: "application/json",
    });
  });

  it("419(トークン切れ)なら、取り直して1回だけやり直す", async () => {
    document.cookie = "XSRF-TOKEN=old; path=/";
    let count = 0;
    const { routes, calls } = mockApi({
      "POST /api/logout": () => ({ status: ++count === 1 ? 419 : 204 }),
    });

    await api("/logout", { method: "POST" });
    expect(calls("POST /api/logout")[1][1]!.headers).toMatchObject({
      "X-XSRF-TOKEN": "abc=",
    });

    routes["POST /api/logout"] = { status: 419, body: {} };
    const error = await failure(api("/logout", { method: "POST" }));
    expect(error.status).toBe(419);
    expect(calls("POST /api/logout")).toHaveLength(4);
  });

  it("401ならログイン画面に移る", async () => {
    window.history.replaceState(null, "", "/applications");
    mockApi({ "GET /api/user": { status: 401, body: { message: "Unauthenticated." } } });

    const error = await failure(api("/user"));

    expect(error.message).toBe("ログインし直してください。");
    expect(goTo).toHaveBeenCalledExactlyOnceWith("/login");
  });

  it.each(["/login", "/register"])("%s では、401でも移らない", async (path) => {
    window.history.replaceState(null, "", path);
    mockApi({ "GET /api/user": { status: 401, body: {} } });

    await failure(api("/user"));

    expect(goTo).not.toHaveBeenCalled();
  });

  it("422は項目ごとのエラーを持つ", async () => {
    mockApi({
      "GET /api/user": {
        status: 422,
        body: { message: "A (and 1 more error)", errors: { email: ["必須です。"] } },
      },
    });

    const error = await failure(api("/user"));

    expect(error.errors).toEqual({ email: ["必須です。"] });
    expect(error.message).toBe("入力内容を確認してください。");
  });

  it.each([
    [409, "状態が変わっています。", "状態が変わっています。"],
    [422, "その変更はできません。", "その変更はできません。"],
    [429, "Too Many Attempts.", "時間をおいて試してください。"],
    [500, "SQLSTATE[HY000]", "サーバーで問題が起きました。時間をおいて試してください。"],
  ])("%i の文言", async (status, message, shown) => {
    mockApi({ "GET /api/user": { status, body: { message } } });

    expect((await failure(api("/user"))).message).toBe(shown);
  });

  it.each([429, 503])("%i でも、API が見せてよいと伝えた理由はそのまま出す", async (status) => {
    mockApi({ "GET /api/user": { status, body: { message: "x", user_message: "上限に達しました。" } } });

    expect((await failure(api("/user"))).message).toBe("上限に達しました。");
  });

  it("JSONでないエラーでも壊れない", async () => {
    vi.stubGlobal("fetch", async () => new Response("<html>", { status: 502 }));

    expect((await failure(api("/user"))).status).toBe(502);
  });

  it("成功なのにJSONでなければ、ほかの失敗と同じ形で伝える", async () => {
    vi.stubGlobal("fetch", async () => new Response("<html>", { status: 200 }));

    expect((await failure(api("/user"))).message).toBe(
      "応答を読み取れませんでした。画面を読み込み直してください。",
    );
  });

  it("通信できなければ status は 0", async () => {
    mockApi({ "GET /api/user": new TypeError("Failed to fetch") });

    const error = await failure(api("/user"));

    expect(error.status).toBe(0);
    expect(error.message).toBe("通信できませんでした。接続を確かめて、もう一度試してください。");
  });
});
