import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { goTo } from "@/lib/navigate";
import type { Reminder, User } from "@/lib/types";
import { mockApi } from "@/test/mockApi";
import { AppShell } from "./AppShell";

vi.mock("@/lib/navigate", () => ({ goTo: vi.fn() }));
vi.mock("next/navigation", () => ({ usePathname: () => "/applications/3" }));
beforeEach(() => vi.mocked(goTo).mockClear());

const user: User = { id: 1, name: "山田", email: "a@example.com", is_demo: false };
const reminder: Reminder = {
  id: 7,
  kind: "three_days",
  target_at: "2027-01-08T01:00:00.000000Z",
  application_id: 3,
  company_name: "青空システム",
  schedule_title: "一次面接",
};

function setup(overrides: Parameters<typeof mockApi>[0] = {}) {
  const mock = mockApi({
    "GET /api/user": { body: { data: user } },
    "GET /api/reminders": {
      body: {
        data: [reminder, { ...reminder, id: 8, kind: "today", schedule_title: "書類結果" }],
        unread_count: 2,
      },
    },
    ...overrides,
  });
  render(<AppShell><p>本文</p></AppShell>);
  return { ...mock, actor: userEvent.setup() };
}

describe("AppShell", () => {
  it("利用者を確かめてから中身を出し、今いる場所を示す", async () => {
    setup();
    expect(screen.queryByText("本文")).not.toBeInTheDocument();

    expect(await screen.findByText("本文")).toBeInTheDocument();
    expect(screen.getByText("山田")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "応募先" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "ホーム" })).not.toHaveAttribute("aria-current");
    expect(screen.queryByText(/実際の個人情報は入力しないでください/)).not.toBeInTheDocument();
  });

  it("デモ利用者には注意を出す", async () => {
    setup({ "GET /api/user": { body: { data: { ...user, is_demo: true } } } });

    expect(await screen.findByText(/実際の個人情報は入力しないでください/)).toBeInTheDocument();
  });

  it("読み込みに失敗したら、再試行できる", async () => {
    const { routes, actor } = setup({ "GET /api/user": new TypeError() });
    const retry = await screen.findByRole("button", { name: "再試行" });
    expect(screen.getByRole("alert")).toHaveTextContent("通信できませんでした");

    routes["GET /api/user"] = { body: { data: user } };
    await actor.click(retry);

    expect(await screen.findByText("本文")).toBeInTheDocument();
  });

  it("デモ利用者が消された後(401)は、エラーではなくログイン画面に移る", async () => {
    setup({ "GET /api/user": { status: 401, body: {} } });

    await waitFor(() => expect(goTo).toHaveBeenCalledWith("/login"));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("ログアウトするとログイン画面に移る。失敗したら移らず知らせる", async () => {
    const { routes, actor } = setup({ "POST /api/logout": new TypeError() });
    const button = await screen.findByRole("button", { name: "ログアウト" });

    await actor.click(button);
    expect(await screen.findByRole("alert")).toHaveTextContent("通信できませんでした");
    expect(goTo).not.toHaveBeenCalled();

    routes["POST /api/logout"] = { status: 204 };
    await actor.click(button);
    await waitFor(() => expect(goTo).toHaveBeenCalledExactlyOnceWith("/login"));
  });
});

describe("通知", () => {
  it("開くと一覧が出て、既読にすると一覧から消えて未読件数が減る", async () => {
    const { routes, calls, actor } = setup({ "POST /api/reminders/7/read": { status: 204 } });
    const bell = await screen.findByRole("button", { name: "通知 未読2件" });
    expect(bell).toHaveAttribute("aria-expanded", "false");

    await actor.click(bell);
    const [first, second] = screen.getAllByRole("listitem");
    expect(first).toHaveTextContent("3日前: 1/8(金) 10:00 一次面接");
    expect(second).toHaveTextContent("当日: 1/8(金) 10:00 書類結果");
    expect(within(first).getByRole("link", { name: "青空システム" })).toHaveAttribute("href", "/applications/3");

    routes["GET /api/reminders"] = {
      body: { data: [{ ...reminder, id: 8, schedule_title: "書類結果" }], unread_count: 1 },
    };
    await actor.click(within(first).getByRole("button", { name: "既読にする" }));

    expect(await screen.findByRole("button", { name: "通知 未読1件" })).toBeInTheDocument();
    expect(calls("POST /api/reminders/7/read")).toHaveLength(1);
    expect(screen.getAllByRole("listitem")).toHaveLength(1);
    expect(screen.queryByText(/一次面接/)).not.toBeInTheDocument();
  });

  it("続けて押しても、同じ場所に上がってきた次の通知は既読にしない", async () => {
    const { routes, calls, actor } = setup({
      "POST /api/reminders/7/read": { status: 204 },
      "POST /api/reminders/8/read": { status: 204 },
    });
    const clickedAt = vi.spyOn(Event.prototype, "timeStamp", "get").mockReturnValue(1000);
    await actor.click(await screen.findByRole("button", { name: "通知 未読2件" }));
    routes["GET /api/reminders"] = {
      body: { data: [{ ...reminder, id: 8, schedule_title: "書類結果" }], unread_count: 1 },
    };
    await actor.click(screen.getAllByRole("button", { name: "既読にする" })[0]);
    await screen.findByRole("button", { name: "通知 未読1件" });

    const next = screen.getByRole("button", { name: "既読にする" });
    clickedAt.mockReturnValue(1499);
    await actor.click(next);
    expect(calls("POST /api/reminders/8/read")).toHaveLength(0);

    clickedAt.mockReturnValue(1500);
    await actor.click(next);
    await waitFor(() => expect(calls("POST /api/reminders/8/read")).toHaveLength(1));
  });

  it("既読にできなければ知らせ、未読のまま残す", async () => {
    const { actor } = setup({ "POST /api/reminders/7/read": new TypeError() });
    await actor.click(await screen.findByRole("button", { name: "通知 未読2件" }));

    await actor.click(screen.getAllByRole("button", { name: "既読にする" })[0]);

    expect(await screen.findByRole("alert")).toHaveTextContent("通信できませんでした");
    expect(screen.getByRole("button", { name: "通知 未読2件" })).toBeInTheDocument();
  });

  it("予定が消えていて既読にできなければ、理由を出して一覧も取り直す", async () => {
    const { routes, actor } = setup({
      "POST /api/reminders/7/read": { status: 404, body: { message: "見つかりませんでした。" } },
    });
    await actor.click(await screen.findByRole("button", { name: "通知 未読2件" }));

    routes["GET /api/reminders"] = {
      body: { data: [{ ...reminder, id: 8, schedule_title: "書類結果" }], unread_count: 1 },
    };
    await actor.click(screen.getAllByRole("button", { name: "既読にする" })[0]);

    expect(await screen.findByRole("button", { name: "通知 未読1件" })).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent("見つかりませんでした。");
    expect(screen.getAllByRole("listitem")).toHaveLength(1);
  });

  it("通知がなければ、そう表示する", async () => {
    const { actor } = setup({ "GET /api/reminders": { body: { data: [], unread_count: 0 } } });

    await actor.click(await screen.findByRole("button", { name: "通知" }));

    expect(screen.getByText("未読の通知はありません。")).toBeInTheDocument();
  });

  it("通知だけ読み込めなくても、画面は使える", async () => {
    const { routes, actor } = setup({ "GET /api/reminders": { status: 500, body: {} } });
    expect(await screen.findByText("本文")).toBeInTheDocument();
    await actor.click(screen.getByRole("button", { name: "通知" }));

    routes["GET /api/reminders"] = { body: { data: [reminder], unread_count: 1 } };
    await actor.click(await screen.findByRole("button", { name: "再試行" }));

    expect(await screen.findByRole("link", { name: "青空システム" })).toBeInTheDocument();
  });
});
