import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { goTo } from "@/lib/navigate";
import { mockApi } from "@/test/mockApi";
import RegisterPage from "../register/page";
import LoginPage from "./page";

vi.mock("@/lib/navigate", () => ({ goTo: vi.fn() }));
beforeEach(() => {
  vi.mocked(goTo).mockClear();
  window.history.replaceState(null, "", "/login");
});

const config = (enabled: boolean) => ({
  "GET /api/config": { body: { registration_enabled: enabled } },
});

describe("ログイン", () => {
  it("デモを試すと、ホームに移る", async () => {
    mockApi({ ...config(false), "POST /api/demo-login": { status: 201, body: {} } });
    render(<LoginPage />);

    await userEvent.click(screen.getByRole("button", { name: "登録せずにデモを試す" }));

    await waitFor(() => expect(goTo).toHaveBeenCalledExactlyOnceWith("/"));
    expect(screen.getByText(/実際の個人情報は入力しないでください/)).toBeInTheDocument();
  });

  it("デモの上限なら、理由を出してまた押せる", async () => {
    mockApi({ ...config(false), "POST /api/demo-login": { status: 429, body: {} } });
    render(<LoginPage />);
    const button = screen.getByRole("button", { name: "登録せずにデモを試す" });

    await userEvent.click(button);

    expect(await screen.findByRole("alert")).toHaveTextContent("時間をおいて試してください。");
    expect(button).toBeEnabled();
    expect(goTo).not.toHaveBeenCalled();
  });

  it("入力した内容を送り、送信中は二度押しできない", async () => {
    let finish = () => {};
    mockApi(config(false));
    const base = fetch;
    const sent: unknown[] = [];
    vi.stubGlobal("fetch", (path: string, init?: RequestInit) => {
      if (path !== "/api/login") return base(path, init);
      sent.push(JSON.parse(init!.body as string));
      return new Promise<Response>((resolve) => (finish = () => resolve(new Response("{}"))));
    });
    render(<LoginPage />);

    await userEvent.type(screen.getByLabelText("メールアドレス"), "a@example.com");
    await userEvent.type(screen.getByLabelText("パスワード"), "secret12{Enter}");

    await waitFor(() => expect(sent).toEqual([{ email: "a@example.com", password: "secret12" }]));
    screen.getAllByRole("button").forEach((button) => expect(button).toBeDisabled());
    finish();
    await waitFor(() => expect(goTo).toHaveBeenCalledExactlyOnceWith("/"));
  });

  it("422は該当する項目の下に出し、入力したメールアドレスを残す", async () => {
    mockApi({
      ...config(false),
      "POST /api/login": { status: 422, body: { message: "x", errors: { email: ["違います。"] } } },
    });
    render(<LoginPage />);
    const email = screen.getByLabelText("メールアドレス");
    await userEvent.type(email, "a@example.com");

    await userEvent.click(screen.getByRole("button", { name: "ログイン" }));

    await waitFor(() => expect(email).toBeInvalid());
    expect(email).toHaveAccessibleDescription("違います。");
    expect(email).toHaveValue("a@example.com");
    expect(screen.getByLabelText("パスワード")).toBeValid();
  });

  it("登録へのリンクは、登録が有効なときだけ出す", async () => {
    mockApi(config(true));
    const { unmount } = render(<LoginPage />);
    expect(await screen.findByRole("link", { name: "新規登録" })).toHaveAttribute("href", "/register");
    unmount();

    const { calls } = mockApi(config(false));
    render(<LoginPage />);
    await waitFor(() => expect(calls("GET /api/config")).toHaveLength(1));
    expect(screen.queryByRole("link", { name: "新規登録" })).not.toBeInTheDocument();
  });
});

describe("登録", () => {
  it("登録すると、ホームに移る", async () => {
    const { calls } = mockApi({ ...config(true), "POST /api/register": { status: 201, body: {} } });
    render(<RegisterPage />);

    await userEvent.type(await screen.findByLabelText("名前"), "山田");
    await userEvent.type(screen.getByLabelText("メールアドレス"), "a@example.com");
    await userEvent.type(screen.getByLabelText("パスワード"), "secret12");
    await userEvent.click(screen.getByRole("button", { name: "登録する" }));

    await waitFor(() => expect(goTo).toHaveBeenCalledExactlyOnceWith("/"));
    expect(JSON.parse(calls("POST /api/register")[0][1]!.body as string)).toEqual({
      name: "山田", email: "a@example.com", password: "secret12",
    });
  });

  it("登録が無効なら、入力欄を出さない", async () => {
    mockApi(config(false));
    render(<RegisterPage />);

    expect(await screen.findByText("現在、新規登録は受け付けていません。")).toBeInTheDocument();
    expect(screen.queryByLabelText("名前")).not.toBeInTheDocument();
  });
});
