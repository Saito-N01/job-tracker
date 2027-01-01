import type Link from "next/link";
import type { ComponentProps } from "react";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ApplicationDetail as Detail } from "@/lib/types";
import { applicationDetail, schedule } from "@/test/application";
import { mockApi } from "@/test/mockApi";
import { ApplicationDetail } from "./ApplicationDetail";
import { AppShell } from "./AppShell";

const replace = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({
  usePathname: () => "/applications/8",
  useRouter: () => ({ replace }),
  useSearchParams: () => new URLSearchParams(window.location.search),
}));
// テストの next/link は、アプリで動くものと実装が違い、onNavigate を呼ばない。押したら呼ぶだけの代わりを使う。
vi.mock("next/link", () => ({
  default: ({ onNavigate, ...props }: ComponentProps<typeof Link>) => (
    <a
      {...(props as ComponentProps<"a">)}
      onClick={(event) => {
        event.preventDefault();
        onNavigate?.({ preventDefault: () => {} });
      }}
    />
  ),
}));
beforeEach(() => replace.mockClear());

const GET = "GET /api/applications/8";
const reply = (data: Detail) => ({ body: { data } });
const button = (name: string) => screen.getByRole("button", { name });

async function setup(detail: Detail, routes: Parameters<typeof mockApi>[0] = {}) {
  const mock = mockApi({ [GET]: reply(detail), ...routes });
  render(<ApplicationDetail id="8" />);
  await screen.findByRole("heading", { level: 1 });
  const sent = (key: string) => mock.calls(key).map(([, init]) => JSON.parse(init!.body as string));
  return { ...mock, sent, actor: userEvent.setup() };
}

describe("求人の内容", () => {
  it("入力した内容と、編集へのリンクを出す。未入力は - にする", async () => {
    await setup(applicationDetail({
      job_url: "https://example.com/jobs/1", employee_count: 1200, annual_holidays: 0,
      overtime_hours: 20, interest_level: 4, memo: "1行目\n2行目",
    }));
    const value = (name: string) => screen.getByRole("rowheader", { name }).nextElementSibling;

    expect(value("従業員数")).toHaveTextContent("1,200名");
    expect(value("年間休日")).toHaveTextContent("0日");
    expect(value("平均残業時間")).toHaveTextContent("20時間/月");
    expect(value("志望度")).toHaveTextContent("★★★★☆");
    expect(screen.getByRole("img", { name: "5段階中4" })).toBeInTheDocument();
    expect(value("勤務地")).toHaveTextContent("-");
    expect(value("メモ")!.textContent).toBe("1行目\n2行目");
    const link = screen.getByRole("link", { name: "https://example.com/jobs/1" });
    expect(link).toHaveAttribute("href", "https://example.com/jobs/1");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
    expect(screen.getByRole("link", { name: "編集する" })).toHaveAttribute("href", "/applications/8/edit");
  });

  it("存在しない応募なら、一覧へ案内する", async () => {
    mockApi({ [GET]: { status: 404, body: { message: "見つかりませんでした。" } } });
    render(<ApplicationDetail id="8" />);

    expect(await screen.findByRole("alert")).toHaveTextContent("見つかりませんでした。");
    expect(screen.getByRole("link", { name: "応募先の一覧へ" })).toHaveAttribute("href", "/applications");
  });

  it("開いている間に別の画面で削除されたら、消えた内容を出し続けない", async () => {
    const { routes } = await setup(applicationDetail());
    routes[GET] = { status: 404, body: { message: "見つかりませんでした。" } };
    document.dispatchEvent(new Event("visibilitychange"));

    expect(await screen.findByRole("alert")).toHaveTextContent("見つかりませんでした。");
    expect(screen.queryByRole("heading", { level: 1 })).not.toBeInTheDocument();
  });
});

describe("状態の変更", () => {
  const interviewing = applicationDetail({ status: "interviewing", reached_status: "interviewing", latest_history_id: 22 });

  it("進めるとき、見ている履歴のIDを送り、最新の内容に変わる", async () => {
    const { routes, sent, actor } = await setup(applicationDetail(), {
      "POST /api/applications/8/transitions": () => {
        routes[GET] = reply(interviewing);
        return reply(interviewing);
      },
    });
    await actor.click(button("面接へ進める"));

    await waitFor(() => expect(button("面接へ進める")).toBeDisabled());
    expect(sent("POST /api/applications/8/transitions")).toEqual([{ to: "interviewing", expected_history_id: 21 }]);
    expect(button("内定へ進める")).toBeEnabled();
  });

  it("進めるボタンと取り消しは位置が変わらない。続けて押しても、別の操作にならない", async () => {
    const names = () =>
      within(screen.getByRole("region", { name: "選考の状態" }))
        .getAllByRole("button").slice(0, 4)
        .map((item) => [item.textContent, (item as HTMLButtonElement).disabled]);
    const closed = applicationDetail({ status: "closed", closed_reason: "rejected", latest_history_id: 22 });
    const { routes, actor } = await setup(applicationDetail(), {
      "POST /api/applications/8/transitions": () => {
        routes[GET] = reply(closed);
        return reply(closed);
      },
    });
    expect(names()).toEqual([
      ["書類選考へ進める", true], ["面接へ進める", false], ["内定へ進める", false], ["直前の変更を取り消す", false],
    ]);
    await actor.click(button("不合格で終了"));

    await waitFor(() => expect(names()).toEqual([
      ["書類選考へ進める", true], ["面接へ進める", true], ["内定へ進める", true], ["直前の変更を取り消す", false],
    ]));
  });

  it("終了は、理由も送る", async () => {
    const { sent, actor } = await setup(applicationDetail(), {
      "POST /api/applications/8/transitions": reply(applicationDetail()),
    });
    await actor.click(button("不合格で終了"));

    expect(sent("POST /api/applications/8/transitions")).toEqual([
      { to: "closed", closed_reason: "rejected", expected_history_id: 21 },
    ]);
  });

  it("別の画面で変わっていたら(409)、理由を出して最新の内容にする", async () => {
    const { routes, actor } = await setup(applicationDetail(), {
      "POST /api/applications/8/transitions": () => {
        routes[GET] = reply(interviewing);
        return { status: 409, body: { message: "別の画面で変更されています。" } };
      },
    });
    await actor.click(button("内定へ進める"));

    expect(await screen.findByRole("alert")).toHaveTextContent("別の画面で変更されています。");
    expect(button("面接へ進める")).toBeDisabled();
  });

  it("直前の変更を取り消せる。登録した直後は取り消せない", async () => {
    const registered = applicationDetail({ status: "considering", reached_status: "considering", latest_history_id: 20 });
    registered.histories[1].reverted_at = "2027-01-03T00:00:00Z";
    const { routes, sent, actor } = await setup(applicationDetail(), {
      "POST /api/applications/8/undo": () => {
        routes[GET] = reply(registered);
        return reply(registered);
      },
    });
    await actor.click(button("直前の変更を取り消す"));

    await waitFor(() => expect(button("直前の変更を取り消す")).toBeDisabled());
    expect(sent("POST /api/applications/8/undo")).toEqual([{ expected_history_id: 21 }]);
  });
});

it("履歴は新しい順で、取り消した分には線を引く", async () => {
  await setup(applicationDetail({
    status: "considering", reached_status: "considering", latest_history_id: 20,
    histories: [
      { id: 20, from_status: null, to_status: "considering", closed_reason: null, changed_at: "2027-01-01T00:00:00Z", reverted_at: null },
      { id: 21, from_status: "considering", to_status: "closed", closed_reason: "withdrawn", changed_at: "2027-01-02T00:00:00Z", reverted_at: "2027-01-03T00:00:00Z" },
    ],
  }));

  const items = within(screen.getByRole("list", { name: "状態の履歴" })).getAllByRole("listitem");
  expect(items.map((item) => item.textContent)).toEqual([
    "1/2(土) 9:00終了（応募見送り）取り消し済み",
    "1/1(金) 9:00検討中で登録",
  ]);
  expect(items[0].querySelector("del")).toHaveTextContent("終了（応募見送り）");
  expect(items[1].querySelector("del")).toBeNull();
});

describe("予定", () => {
  it("追加: 日本時間として送り、閉じて一覧に出す", async () => {
    const { routes, sent, actor } = await setup(applicationDetail(), {
      "POST /api/applications/8/schedules": () => {
        routes[GET] = reply(applicationDetail({ schedules: [schedule()] }));
        return { status: 201, body: { data: schedule() } };
      },
    });
    expect(screen.getByText("予定はありません。")).toBeInTheDocument();
    await actor.click(button("予定を追加"));
    await actor.selectOptions(screen.getByLabelText("種類"), "面接");
    await actor.type(screen.getByLabelText(/^予定名/), "一次面接");
    await actor.type(screen.getByLabelText(/^日時/), "2027-01-08T10:00");
    await actor.click(button("追加する"));

    expect(await screen.findByText("1/8(金) 10:00")).toBeInTheDocument();
    expect(screen.queryByLabelText(/^予定名/)).not.toBeInTheDocument();
    expect(sent("POST /api/applications/8/schedules")).toEqual([
      { type: "interview", title: "一次面接", scheduled_at: "2027-01-08T10:00+09:00", review_memo: null },
    ]);
  });

  it("追加に失敗したら項目の下に理由を出し、閉じて開き直すと消えている", async () => {
    const { actor } = await setup(applicationDetail(), {
      "POST /api/applications/8/schedules": { status: 422, body: { errors: { scheduled_at: ["日時を入力してください。"] } } },
    });
    await actor.click(button("予定を追加"));
    await actor.type(screen.getByLabelText(/^予定名/), "面談");
    await actor.click(button("追加する"));

    await waitFor(() => expect(screen.getByLabelText(/^日時/)).toHaveAccessibleDescription("日時を入力してください。"));
    expect(screen.getByLabelText(/^日時/)).toHaveFocus();
    expect(screen.getByLabelText(/^予定名/)).toHaveValue("面談");

    await actor.click(button("やめる"));
    await actor.click(button("予定を追加"));
    expect(screen.getByLabelText(/^日時/)).not.toHaveAccessibleDescription();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("編集: 今の内容が日本時間で入り、変えた項目だけを送る", async () => {
    const { sent, actor } = await setup(applicationDetail({ schedules: [schedule()] }), {
      "PATCH /api/schedules/5": { body: { data: schedule() } },
    });
    await actor.click(button("一次面接を編集"));
    expect(screen.getByLabelText(/^日時/)).toHaveValue("2027-01-08T10:00");
    await actor.type(screen.getByLabelText("振り返りメモ"), "志望動機を聞かれた");
    await actor.click(button("保存する"));

    await waitFor(() => expect(screen.queryByLabelText("振り返りメモ")).not.toBeInTheDocument());
    expect(sent("PATCH /api/schedules/5")).toEqual([{ review_memo: "志望動機を聞かれた" }]);
  });

  it("完了と、未完了に戻す操作ができる", async () => {
    const done = schedule({ done_at: "2027-01-08T03:00:00Z", review_memo: "よく話せた" });
    const { routes, sent, actor } = await setup(applicationDetail({ schedules: [schedule()] }), {
      "PATCH /api/schedules/5": () => {
        routes[GET] = reply(applicationDetail({ schedules: [done] }));
        return { body: { data: done } };
      },
    });
    await actor.click(button("一次面接を完了にする"));
    await actor.click(await screen.findByRole("button", { name: "一次面接を未完了に戻す" }));

    expect(sent("PATCH /api/schedules/5")).toEqual([{ done: true }, { done: false }]);
    expect(screen.getByText("よく話せた")).toBeInTheDocument();
  });

  it("削除は、確認してから行う", async () => {
    const { calls, actor } = await setup(applicationDetail({ schedules: [schedule()] }), {
      "DELETE /api/schedules/5": { status: 204 },
    });
    await actor.click(button("一次面接を削除"));
    await actor.click(button("やめる"));
    expect(calls("DELETE /api/schedules/5")).toHaveLength(0);

    await actor.click(button("一次面接を削除"));
    await actor.click(button("削除する"));
    await waitFor(() => expect(calls("DELETE /api/schedules/5")).toHaveLength(1));
  });

  it("別の画面で消えていたら、理由を出して一覧も新しくする", async () => {
    const { routes, actor } = await setup(applicationDetail({ schedules: [schedule()] }), {
      "PATCH /api/schedules/5": () => {
        routes[GET] = reply(applicationDetail());
        return { status: 404, body: { message: "見つかりませんでした。" } };
      },
    });
    await actor.click(button("一次面接を完了にする"));

    expect(await screen.findByText("予定はありません。")).toBeInTheDocument();
    expect(await screen.findByRole("alert")).toHaveTextContent("見つかりませんでした。");
  });
});

it("予定を消したら、上部の未読件数も新しくなる", async () => {
  const { routes } = mockApi({
    "GET /api/user": { body: { data: { id: 1, name: "山田", email: "a@example.com", is_demo: false } } },
    "GET /api/reminders": { body: { data: [], unread_count: 2 } },
    [GET]: reply(applicationDetail({ schedules: [schedule()] })),
    "DELETE /api/schedules/5": () => {
      routes[GET] = reply(applicationDetail());
      routes["GET /api/reminders"] = { body: { data: [], unread_count: 1 } };
      return { status: 204 };
    },
  });
  render(<AppShell><ApplicationDetail id="8" /></AppShell>);
  expect(await screen.findByRole("button", { name: "通知 未読2件" })).toBeInTheDocument();
  await userEvent.click(await screen.findByRole("button", { name: "一次面接を削除" }));
  await userEvent.click(button("削除する"));

  expect(await screen.findByRole("button", { name: "通知 未読1件" })).toBeInTheDocument();
});

it("終了したら、上部の未読件数も新しくなる", async () => {
  const closed = applicationDetail({ status: "closed", closed_reason: "rejected", latest_history_id: 22 });
  const { routes } = mockApi({
    "GET /api/user": { body: { data: { id: 1, name: "山田", email: "a@example.com", is_demo: false } } },
    "GET /api/reminders": { body: { data: [], unread_count: 2 } },
    [GET]: reply(applicationDetail()),
    "POST /api/applications/8/transitions": () => {
      routes[GET] = reply(closed);
      routes["GET /api/reminders"] = { body: { data: [], unread_count: 1 } };
      return reply(closed);
    },
  });
  render(<AppShell><ApplicationDetail id="8" /></AppShell>);
  await screen.findByRole("button", { name: "通知 未読2件" });
  await userEvent.click(await screen.findByRole("button", { name: "不合格で終了" }));

  expect(await screen.findByRole("button", { name: "通知 未読1件" })).toBeInTheDocument();
});

describe("かんばんの「終了」の列に落として移ってきたとき", () => {
  const guide = () => screen.queryByText(/かんばんで「終了」に移したため/);
  beforeEach(() => window.history.replaceState(null, "", "/applications/8?closing=1"));

  it("移った理由と、次にすることを出す。終了したら消え、取り消しても出ない", async () => {
    const { routes, actor } = await setup(applicationDetail());
    expect(guide()).toHaveTextContent("かんばんで「終了」に移したため、この画面を開きました。終了の理由を選んでください。");

    const closed = applicationDetail({ status: "closed", closed_reason: "rejected", latest_history_id: 22 });
    routes["POST /api/applications/8/transitions"] = () => {
      routes[GET] = reply(closed);
      return reply(closed);
    };
    await actor.click(button("不合格で終了"));
    await waitFor(() => expect(guide()).not.toBeInTheDocument());
    expect(window.location.pathname + window.location.search).toBe("/applications/8");

    routes["POST /api/applications/8/undo"] = () => {
      routes[GET] = reply(applicationDetail());
      return reply(applicationDetail());
    };
    await actor.click(button("直前の変更を取り消す"));
    expect(await screen.findByRole("button", { name: "不合格で終了" })).toBeInTheDocument();
    expect(guide()).not.toBeInTheDocument();
  });

  it("失敗したら、案内を残す", async () => {
    const { actor } = await setup(applicationDetail(), {
      "POST /api/applications/8/transitions": new Error("offline"),
    });
    await actor.click(button("不合格で終了"));
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(guide()).toBeInTheDocument();
  });

  it("送信中に別の画面へ移っていたら、そのURLは変えない", async () => {
    const { actor, calls } = await setup(applicationDetail(), {
      "POST /api/applications/8/transitions": () => {
        window.history.replaceState(null, "", "/applications?status=closed");
        return reply(applicationDetail());
      },
    });
    await actor.click(button("不合格で終了"));
    await waitFor(() => expect(calls(GET)).toHaveLength(2));
    expect(window.location.pathname + window.location.search).toBe("/applications?status=closed");
  });

  it("普通に開いたときは出さない", async () => {
    window.history.replaceState(null, "", "/applications/8");
    await setup(applicationDetail());
    expect(guide()).not.toBeInTheDocument();
  });
});

describe("書きかけの予定", () => {
  const leavePage = () => {
    const event = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(event);
    return event.defaultPrevented ? "確認する" : "そのまま移る";
  };

  it("書いた後だけ、閉じる前や別の予定を開く前に確認する", async () => {
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    const { actor } = await setup(applicationDetail({ schedules: [schedule(), schedule({ id: 6, title: "二次面接" })] }));
    await actor.click(button("一次面接を編集"));
    expect(leavePage()).toBe("そのまま移る");
    await actor.type(screen.getByLabelText("振り返りメモ"), "書きかけ");
    expect(leavePage()).toBe("確認する");

    await actor.click(button("二次面接を編集"));
    expect(confirm).toHaveBeenCalledOnce();
    expect(screen.getByLabelText("振り返りメモ")).toHaveValue("書きかけ");

    confirm.mockReturnValue(true);
    await actor.click(button("二次面接を編集"));
    expect(screen.getByLabelText(/^予定名/)).toHaveValue("二次面接");
    expect(screen.getByLabelText("振り返りメモ")).toHaveValue("");
    expect(leavePage()).toBe("そのまま移る");
  });

  it("「やめる」は確認せずに閉じ、その後は何も聞かない", async () => {
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    const { actor } = await setup(applicationDetail());
    await actor.click(button("予定を追加"));
    await actor.type(screen.getByLabelText(/^予定名/), "面談");
    await actor.click(button("やめる"));

    expect(screen.queryByLabelText(/^予定名/)).not.toBeInTheDocument();
    expect(confirm).not.toHaveBeenCalled();
    expect(leavePage()).toBe("そのまま移る");
  });

  it("リンクとログアウトでも確認し、断ればその場に残る", async () => {
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    const { calls } = mockApi({
      "GET /api/user": { body: { data: { id: 1, name: "山田", email: "a@example.com", is_demo: false } } },
      "GET /api/reminders": { body: { data: [], unread_count: 0 } },
      [GET]: reply(applicationDetail()),
    });
    render(<AppShell><ApplicationDetail id="8" /></AppShell>);
    await userEvent.click(await screen.findByRole("button", { name: "予定を追加" }));
    await userEvent.type(screen.getByLabelText(/^予定名/), "面談");

    await userEvent.click(screen.getByRole("link", { name: "応募先" }));
    await userEvent.click(screen.getByRole("link", { name: "編集する" }));
    await userEvent.click(button("ログアウト"));
    expect(confirm).toHaveBeenCalledTimes(3);
    expect(calls("POST /api/logout")).toHaveLength(0);
    expect(screen.getByLabelText(/^予定名/)).toHaveValue("面談");
  });
});

describe("応募先の削除", () => {
  it("確認してから消し、一覧へ移る", async () => {
    const { calls, actor } = await setup(applicationDetail(), { "DELETE /api/applications/8": { status: 204 } });
    await actor.click(button("この応募先を削除"));
    expect(screen.getByText(/履歴と予定も削除されます。元に戻せません。/)).toBeInTheDocument();
    expect(calls("DELETE /api/applications/8")).toHaveLength(0);
    expect(button("やめる")).toHaveFocus();
    await actor.click(button("削除する"));

    await waitFor(() => expect(replace).toHaveBeenCalledExactlyOnceWith("/applications"));
  });

  it("失敗したら理由を出し、画面を移らない", async () => {
    const { actor } = await setup(applicationDetail(), { "DELETE /api/applications/8": new TypeError() });
    await actor.click(button("この応募先を削除"));
    await actor.click(button("削除する"));

    expect(await screen.findByRole("alert")).toHaveTextContent("通信できませんでした");
    expect(replace).not.toHaveBeenCalled();
  });
});
