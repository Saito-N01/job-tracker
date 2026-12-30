import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Activity } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Application } from "@/lib/types";
import { application, schedule } from "@/test/application";
import { mockApi } from "@/test/mockApi";
import { KanbanBoard } from "./KanbanBoard";

const push = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
beforeEach(() => push.mockClear());

const GET = "GET /api/applications?view=board";
const MOVE = "POST /api/applications/1/transitions";
const reply = (...data: Application[]) => ({ body: { data } });
const column = (name: string) => screen.getByRole("region", { name });
const card = (company = "青空システム") => screen.getByRole("article", { name: company });
const isIn = (name: string) => within(column(name)).queryByRole("article", { name: "青空システム" }) !== null;

async function setup(cards: Application[], routes: Parameters<typeof mockApi>[0] = {}) {
  const mock = mockApi({ [GET]: reply(...cards), ...routes });
  render(<KanbanBoard />);
  await screen.findByRole("region", { name: "検討中" });
  const sent = () => mock.calls(MOVE).map(([, init]) => JSON.parse(init!.body as string));
  return { ...mock, sent, actor: userEvent.setup() };
}

function drag(to: string) {
  const dataTransfer = { setData: vi.fn() };
  fireEvent.dragStart(card(), { dataTransfer });
  fireEvent.dragOver(column(to), { dataTransfer });
  fireEvent.drop(column(to), { dataTransfer });
  fireEvent.dragEnd(card(), { dataTransfer });
}

describe("表示", () => {
  it("状態ごとの列に分け、件数と、カードの内容を出す", async () => {
    await setup([
      application({ salary_min: 400, salary_max: 500, next_schedule: schedule() }),
      application({ id: 2, company_name: "見送り社", status: "closed", closed_reason: "withdrawn", reached_status: "considering" }),
    ]);

    expect(screen.getAllByRole("region").map((item) => item.getAttribute("aria-label"))).toEqual([
      "検討中", "書類選考", "面接", "内定", "終了",
    ]);
    expect(within(column("書類選考")).getByText("1件")).toBeInTheDocument();
    expect(within(column("面接")).getByText("ありません")).toBeInTheDocument();
    expect(card()).toHaveTextContent("400〜500万円");
    expect(card()).toHaveTextContent("1/8(金) 10:00 一次面接");
    expect(within(card()).getByRole("link", { name: "青空システム" })).toHaveAttribute("href", "/applications/1");
    expect(within(column("終了")).getByRole("article")).toHaveTextContent("応募見送り");
  });

  it("終了が20件あるときは、新しい分だけだと示す", async () => {
    await setup(Array.from({ length: 20 }, (_, i) =>
      application({ id: i + 1, company_name: `会社${i}`, status: "closed", closed_reason: "rejected" })));
    expect(within(column("終了")).getByText("新しい20件")).toBeInTheDocument();
  });

  it("読み込めなければ、理由と再試行を出す", async () => {
    const { routes } = mockApi({ [GET]: new Error("offline") });
    render(<KanbanBoard />);
    const retry = await screen.findByRole("button", { name: "再試行" });
    routes[GET] = reply(application());
    await userEvent.click(retry);
    expect(await screen.findByRole("article", { name: "青空システム" })).toBeInTheDocument();
  });
});

describe("メニュー", () => {
  it("許可された変更だけを出し、選ぶと見ている履歴のIDを送ってカードを移す", async () => {
    const { actor, sent, routes } = await setup([application({ latest_history_id: 21 })]);
    routes[MOVE] = () => {
      routes[GET] = reply(application({ status: "interviewing" }));
      return { body: {} };
    };
    await actor.click(screen.getByRole("button", { name: "青空システムの状態を変える" }));

    expect((await screen.findAllByRole("menuitem")).map((item) => item.textContent)).toEqual([
      "面接へ進める", "内定へ進める", "不合格で終了", "選考辞退で終了",
    ]);
    await actor.click(screen.getByRole("menuitem", { name: "面接へ進める" }));

    await waitFor(() => expect(isIn("面接")).toBe(true));
    expect(sent()).toEqual([{ to: "interviewing", expected_history_id: 21 }]);
    expect(screen.getByRole("status")).toHaveTextContent("青空システムを「面接」に変えました。取り消しは詳細画面でできます。");
  });

  it("終了は、選んだ理由も送る", async () => {
    const { actor, sent } = await setup([application()], { [MOVE]: { body: {} } });
    await actor.click(screen.getByRole("button", { name: "青空システムの状態を変える" }));
    await actor.click(await screen.findByRole("menuitem", { name: "不合格で終了" }));
    await waitFor(() => expect(sent()).toEqual([{ to: "closed", closed_reason: "rejected", expected_history_id: 1 }]));
  });

  const moveTo = async (actor: ReturnType<typeof userEvent.setup>, item: string) => {
    await actor.click(screen.getByRole("button", { name: "青空システムの状態を変える" }));
    await actor.click(await screen.findByRole("menuitem", { name: item }));
  };

  it("変えた後は、移った先の同じカードのボタンにフォーカスを戻す", async () => {
    const { actor, routes } = await setup([application()]);
    routes[MOVE] = () => {
      routes[GET] = reply(application({ status: "interviewing" }));
      return { body: {} };
    };
    await moveTo(actor, "面接へ進める");
    await waitFor(() => expect(isIn("面接")).toBe(true));
    await waitFor(() => expect(within(card()).getByRole("button")).toHaveFocus());
  });

  it("終了してボタンがなくなったら、会社名のリンクにフォーカスを移す", async () => {
    const { actor, routes } = await setup([application()]);
    routes[MOVE] = () => {
      routes[GET] = reply(application({ status: "closed", closed_reason: "rejected" }));
      return { body: {} };
    };
    await moveTo(actor, "不合格で終了");
    await waitFor(() => expect(isIn("終了")).toBe(true));
    await waitFor(() => expect(within(card()).getByRole("link")).toHaveFocus());
  });

  it("失敗したときも、同じボタンにフォーカスを戻す", async () => {
    const { actor } = await setup([application()], { [MOVE]: new Error("offline") });
    await moveTo(actor, "面接へ進める");
    await screen.findByRole("alert");
    await waitFor(() => expect(within(card()).getByRole("button")).toHaveFocus());
  });

  it("終了したカードは、メニューもドラッグもできない", async () => {
    await setup([application({ status: "closed", closed_reason: "rejected" })]);
    expect(within(card()).queryByRole("button")).not.toBeInTheDocument();
    expect(card()).toHaveAttribute("draggable", "false");
  });
});

describe("ドラッグ", () => {
  it("進める列に落とすと、状態を変える", async () => {
    const { sent } = await setup([application()], { [MOVE]: { body: {} } });
    drag("内定");
    await waitFor(() => expect(sent()).toEqual([{ to: "offered", expected_history_id: 1 }]));
  });

  it("カードをドラッグしている間だけ、列に入った瞬間から受け付ける", async () => {
    await setup([application()]);
    const dataTransfer = { setData: vi.fn() };
    // fireEvent は、ブラウザの既定の動き(受け付けない)が止められたら false を返す。
    const accepts = () => [
      !fireEvent.dragEnter(column("面接"), { dataTransfer }),
      !fireEvent.dragOver(column("面接"), { dataTransfer }),
    ];
    expect(accepts()).toEqual([false, false]);
    fireEvent.dragStart(card(), { dataTransfer });
    expect(accepts()).toEqual([true, true]);
  });

  it("進めない列に落とすと、APIを呼ばずに理由を出す", async () => {
    const { sent } = await setup([application()]);
    drag("検討中");
    expect(screen.getByRole("alert")).toHaveTextContent("青空システムは「書類選考」から「検討中」に変えられません。");
    expect(sent()).toEqual([]);
    expect(isIn("書類選考")).toBe(true);
  });

  it("終了の列に落とすと、理由を選ぶため詳細画面へ移る", async () => {
    const { sent } = await setup([application()]);
    drag("終了");
    expect(push).toHaveBeenCalledExactlyOnceWith("/applications/1?closing=1");
    expect(sent()).toEqual([]);
  });

  it("元の列に落としたときと、カード以外を落としたときは何もしない", async () => {
    const { sent } = await setup([application()]);
    drag("書類選考");
    fireEvent.drop(column("面接"), { dataTransfer: {} });
    expect(sent()).toEqual([]);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("失敗したら、カードは元の列のまま理由を出す", async () => {
    await setup([application()], { [MOVE]: new Error("offline") });
    drag("面接");
    expect(await screen.findByRole("alert")).toHaveTextContent("通信できませんでした");
    expect(isIn("書類選考")).toBe(true);
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("別の画面で変わっていたら(409)、理由を出して最新の列に移す", async () => {
    const { routes } = await setup([application()], {
      [MOVE]: { status: 409, body: { message: "状態が別の画面で変更されています。" } },
    });
    routes[GET] = reply(application({ status: "offered" }));
    drag("面接");
    expect(await screen.findByRole("alert")).toHaveTextContent("状態が別の画面で変更されています。");
    expect(isIn("内定")).toBe(true);
  });
});

it("別の画面へ移って戻ったら、前の知らせと失敗の理由は残さない", async () => {
  mockApi({ [GET]: reply(application()), [MOVE]: new Error("offline") });
  // Next.js は移る前の画面を、Activity で隠したまま残す。
  const screenWith = (mode: "visible" | "hidden") => <Activity mode={mode}><KanbanBoard /></Activity>;
  const { rerender } = render(screenWith("visible"));
  await screen.findByRole("region", { name: "検討中" });

  for (const to of ["検討中", "面接"]) {
    drag(to);
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    rerender(screenWith("hidden"));
    rerender(screenWith("visible"));
    await waitFor(() => expect(screen.queryByRole("alert")).not.toBeInTheDocument());
  }
});
