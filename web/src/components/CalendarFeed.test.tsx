import { Activity } from "react";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { mockApi } from "@/test/mockApi";
import { CalendarFeed } from "./CalendarFeed";

const GET = "GET /api/calendar-feed";
const POST = "POST /api/calendar-feed";
const DELETE = "DELETE /api/calendar-feed";

const FIRST = "2027-01-05T01:30:00.000000Z";
const SECOND = "2027-01-06T01:30:00.000000Z";
const url = (name: string) => `http://localhost:8080/api/calendar/${name}.ics`;

const button = (name: string) => screen.getByRole("button", { name });
const urlBox = () => screen.queryByRole<HTMLInputElement>("textbox", { name: "カレンダー用のURL" });
const returnToTab = () => act(() => void document.dispatchEvent(new Event("visibilitychange")));

/** 発行と停止で、次に読む発行日時も変わる API。 */
function setup(initial: string | null = null) {
  const server = { created_at: initial };
  const mock = mockApi({
    [GET]: () => ({ body: { ...server } }),
    [POST]: () => {
      const reissued = server.created_at !== null;
      server.created_at = reissued ? SECOND : FIRST;
      return { status: 201, body: { url: url(reissued ? "new" : "first"), ...server } };
    },
    [DELETE]: () => {
      server.created_at = null;
      return { status: 204 };
    },
  });
  const actor = userEvent.setup();
  const screenWith = (mode: "visible" | "hidden") => <Activity mode={mode}><CalendarFeed /></Activity>;
  const { rerender } = render(screenWith("visible"));
  return { ...mock, server, actor, show: (mode: "visible" | "hidden") => rerender(screenWith(mode)) };
}

async function issue(actor: ReturnType<typeof userEvent.setup>) {
  await actor.click(await screen.findByRole("button", { name: "URLを発行" }));
  await waitFor(() => expect(urlBox()).toHaveValue(url("first")));
  await waitFor(() => expect(button("URLを作り直す")).toBeEnabled());
}

it("発行前は、カレンダーに渡す内容と渡さない内容を出す", async () => {
  setup();
  expect(await screen.findByRole("button", { name: "URLを発行" })).toBeInTheDocument();
  expect(screen.getByText("会社名、予定の名前、種類、日時、応募先の詳細画面へのリンク")).toBeInTheDocument();
  expect(screen.getByText("メモ、振り返り、年収などの求人情報")).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "連携を止める" })).not.toBeInTheDocument();
});

it("発行済みなら、日時だけを出してURLは出さない", async () => {
  setup(FIRST);
  expect(await screen.findByText("2027年1月5日 10:30")).toBeInTheDocument();
  expect(screen.getByText(/もう一度表示できません/)).toBeInTheDocument();
  expect(urlBox()).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "URLを発行" })).not.toBeInTheDocument();
});

it("発行すると、URLと注意と登録のしかたを出す", async () => {
  const { actor } = setup();
  await issue(actor);
  expect(screen.getByText(/このURLは、今だけ表示されます。/)).toBeInTheDocument();
  expect(screen.getByRole("heading", { name: "登録のしかた" })).toBeInTheDocument();
});

describe("発行したURLを出しておく間", () => {
  it("カレンダーのタブへ行って戻っても消えない", async () => {
    const { actor, calls } = setup();
    await issue(actor);
    const before = calls(GET).length;
    returnToTab();
    await waitFor(() => expect(calls(GET).length).toBe(before + 1));
    await act(async () => {});
    expect(urlBox()).toHaveValue(url("first"));
  });

  it("発行した直後の取り直しに失敗しても消えない", async () => {
    const { actor, routes } = setup();
    const start = await screen.findByRole("button", { name: "URLを発行" });
    routes[GET] = new Error("offline");
    await actor.click(start);
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(urlBox()).toHaveValue(url("first"));
  });

  it("アプリの別の画面へ移って戻ると消える", async () => {
    const { actor, show } = setup();
    await issue(actor);
    show("hidden");
    show("visible");
    expect(await screen.findByText("2027年1月5日 10:30")).toBeInTheDocument();
    expect(urlBox()).not.toBeInTheDocument();
  });

  it("発行の途中で別の画面へ移ったら、後から届いたURLも残さない", async () => {
    const { actor, show, calls } = setup();
    const start = await screen.findByRole("button", { name: "URLを発行" });
    // 発行の応答だけを、別の画面へ移った後まで待たせる。
    const answer = fetch;
    let arrive = () => {};
    const moved = new Promise<void>((resolve) => (arrive = resolve));
    vi.stubGlobal("fetch", async (path: string, init?: RequestInit) => {
      const response = await answer(path, init);
      if (init?.method === "POST") await moved;
      return response;
    });

    await actor.click(start);
    await waitFor(() => expect(calls(POST)).toHaveLength(1));
    show("hidden");
    await act(async () => arrive());
    await waitFor(() => expect(calls(GET).length).toBeGreaterThan(1));
    show("visible");
    expect(await screen.findByText("2027年1月5日 10:30")).toBeInTheDocument();
    expect(urlBox()).not.toBeInTheDocument();
  });

  it.each([
    ["作り直されたら", SECOND],
    ["止められたら", null],
  ])("別のタブで%s、使えなくなったURLを消す", async (_, created_at) => {
    const { actor, server } = setup();
    await issue(actor);
    server.created_at = created_at;
    returnToTab();
    await waitFor(() => expect(urlBox()).not.toBeInTheDocument());
  });
});

describe("コピー", () => {
  it("できたら知らせる", async () => {
    const { actor } = setup();
    const writeText = vi.spyOn(navigator.clipboard, "writeText");
    await issue(actor);
    await actor.click(button("コピー"));
    expect(writeText).toHaveBeenCalledWith(url("first"));
    expect(await screen.findByRole("status")).toHaveTextContent("コピーしました");
  });

  it.each([
    ["断られた", () => void vi.spyOn(navigator.clipboard, "writeText").mockRejectedValue(new Error("denied"))],
    ["使えない", () => void vi.spyOn(navigator, "clipboard", "get").mockReturnValue(undefined as never)],
  ])("%sときは、手でコピーできるよう全文を選ぶ", async (_, prepare) => {
    const { actor } = setup();
    prepare();
    await issue(actor);
    await actor.click(button("コピー"));
    expect(await screen.findByText(/コピーできませんでした。/)).toBeInTheDocument();
    const box = urlBox()!;
    expect([box.selectionStart, box.selectionEnd]).toEqual([0, url("first").length]);
  });
});

it("作り直しは、確認してから送り、新しいURLを出す", async () => {
  const { actor, calls } = setup(FIRST);
  await actor.click(await screen.findByRole("button", { name: "URLを作り直す" }));
  expect(screen.getByText(/登録済みのカレンダーは更新されなくなります。/)).toBeInTheDocument();
  expect(calls(POST)).toHaveLength(0);

  await actor.click(button("作り直す"));
  await waitFor(() => expect(urlBox()).toHaveValue(url("new")));
  // 確認の表示は閉じて、押し間違いで続けて作り直さないようにする。
  await waitFor(() => expect(button("URLを作り直す")).toBeEnabled());
  expect(calls(POST)).toHaveLength(1);
});

it("停止は、確認してから送り、発行前に戻す", async () => {
  const { actor, calls } = setup();
  await issue(actor);
  await actor.click(button("連携を止める"));
  expect(calls(DELETE)).toHaveLength(0);

  await actor.click(button("止める"));
  expect(await screen.findByRole("button", { name: "URLを発行" })).toBeInTheDocument();
  expect(urlBox()).not.toBeInTheDocument();
  expect(calls(DELETE)).toHaveLength(1);
});

it("作り直しに失敗したら、理由を出して前の表示を保つ", async () => {
  const { actor, routes } = setup(FIRST);
  routes[POST] = new Error("offline");
  await actor.click(await screen.findByRole("button", { name: "URLを作り直す" }));
  await actor.click(button("作り直す"));
  expect(await screen.findByRole("alert")).toHaveTextContent("通信できませんでした。");
  expect(screen.getByText("2027年1月5日 10:30")).toBeInTheDocument();
});

it("状態を読み込めなければ、発行のボタンは出さず、再試行を出す", async () => {
  mockApi({ [GET]: new Error("offline") });
  render(<CalendarFeed />);
  expect(await screen.findByRole("button", { name: "再試行" })).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "URLを発行" })).not.toBeInTheDocument();
});
