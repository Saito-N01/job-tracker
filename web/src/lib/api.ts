import { goTo } from "./navigate";

export class ApiError extends Error {
  constructor(
    /** 通信できなかったときは 0 */
    readonly status: number,
    message: string,
    readonly errors: Record<string, string[]> = {},
  ) {
    super(message);
    this.name = "ApiError";
  }
}

interface Options {
  method?: "GET" | "POST" | "PATCH" | "DELETE";
  body?: unknown;
}

/** Laravel の API を呼ぶ。失敗はすべて ApiError になる。 */
export async function api<T>(path: string, options: Options = {}): Promise<T> {
  let response = await send(path, options);

  // 長く開いた画面などでトークンが古い。処理の前に断られているので、送り直しても二重にならない。
  if (response.status === 419) {
    await fetchCsrfCookie();
    response = await send(path, options);
  }

  if (!response.ok) {
    if (response.status === 401 && !isGuestPage()) goTo("/login");
    throw await toApiError(response);
  }

  if (response.status === 204) return undefined as T;

  try {
    return (await response.json()) as T;
  } catch {
    throw new ApiError(
      response.status,
      "応答を読み取れませんでした。画面を読み込み直してください。",
    );
  }
}

async function send(path: string, { method = "GET", body }: Options): Promise<Response> {
  const headers: Record<string, string> = { Accept: "application/json" };

  if (method !== "GET") {
    if (csrfToken() === undefined) await fetchCsrfCookie();
    headers["X-XSRF-TOKEN"] = csrfToken() ?? "";
  }
  if (body !== undefined) headers["Content-Type"] = "application/json";

  return request(`/api${path}`, { method, headers, body: JSON.stringify(body) });
}

function fetchCsrfCookie(): Promise<Response> {
  return request("/sanctum/csrf-cookie");
}

async function request(url: string, init?: RequestInit): Promise<Response> {
  try {
    return await fetch(url, init);
  } catch {
    throw new ApiError(0, "通信できませんでした。接続を確かめて、もう一度試してください。");
  }
}

function csrfToken(): string | undefined {
  const value = document.cookie.match(/(?:^|; )XSRF-TOKEN=([^;]+)/)?.[1];
  return value && decodeURIComponent(value);
}

function isGuestPage(): boolean {
  return ["/login", "/register"].includes(window.location.pathname);
}

async function toApiError(response: Response): Promise<ApiError> {
  // Laravel の外(Caddy など)のエラーは JSON とは限らない。
  const body = await response.json().catch(() => ({}));
  return new ApiError(response.status, messageFor(response.status, body), body.errors);
}

/** 利用者向けの日本語は API が返す。Laravel が決めた英語になる場合だけ、ここで言い換える。 */
function messageFor(status: number, body: { message?: string; user_message?: string; errors?: unknown }): string {
  // 429 と 500番台でも、API が見せてよいと決めた理由は伝える。
  if (body.user_message) return body.user_message;
  if (status >= 500) return "サーバーで問題が起きました。時間をおいて試してください。";
  if (status === 401) return "ログインし直してください。";
  if (status === 419) return "画面を読み込み直してから、もう一度試してください。";
  if (status === 429) return "時間をおいて試してください。";
  if (body.errors) return "入力内容を確認してください。";
  return body.message || "処理できませんでした。";
}
