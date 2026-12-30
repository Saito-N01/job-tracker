import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { application } from "@/test/application";
import { mockApi } from "@/test/mockApi";
import { ApplicationList } from "./ApplicationList";

const nav = vi.hoisted(() => ({ query: "", push: vi.fn(), rerender: () => {} }));
vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(nav.query),
  useRouter: () => ({ push: nav.push }),
}));
beforeEach(() => {
  nav.query = "";
  nav.push.mockReset().mockImplementation((url: string) => {
    nav.query = url.split("?")[1] ?? "";
    act(() => nav.rerender());
  });
});

const page = (data: unknown[], meta = {}) => ({
  body: { data, meta: { current_page: 1, last_page: 1, total: data.length, ...meta } },
});
const five = [1, 2, 3, 4, 5].map((id) => application({ id, company_name: `会社${id}` }));

function setup(routes: Parameters<typeof mockApi>[0]) {
  const mock = mockApi(routes);
  const view = render(<ApplicationList />);
  nav.rerender = () => view.rerender(<ApplicationList />);
  return { ...mock, actor: userEvent.setup() };
}

describe("一覧", () => {
  it("会社名、進み具合、次の予定、年収、働き方を出す", async () => {
    setup({
      "GET /api/applications": page([
        application({
          id: 3, salary_min: 400, salary_max: 550, work_style: "remote",
          next_schedule: {
            id: 9, application_id: 3, type: "interview", title: "一次面接",
            scheduled_at: "2027-01-08T01:00:00.000000Z", done_at: null, review_memo: null,
          },
        }),
        application({ id: 4, company_name: "空欄社" }),
      ]),
    });

    const row = (await screen.findByRole("link", { name: "青空システム" })).closest("tr")!;
    expect(screen.getByRole("link", { name: "青空システム" })).toHaveAttribute("href", "/applications/3");
    for (const text of ["エンジニア", "1/8(金) 10:00 一次面接", "400〜550万円", "フルリモート"]) {
      expect(row).toHaveTextContent(text);
    }
    const empty = screen.getByRole("link", { name: "空欄社" }).closest("tr")!;
    expect(within(empty).getAllByRole("cell").slice(3).map((cell) => cell.textContent)).toEqual(["次の予定-", "年収-", "働き方-"]);
    expect(screen.getByRole("heading")).toHaveTextContent("応募先 2件");
  });

  it("URLの条件で読み込み、条件を変えると1ページ目に戻る", async () => {
    nav.query = "q=%E9%9D%92%E7%A9%BA&status=closed&sort=company_name&page=2";
    const { calls, actor } = setup({
      [`GET /api/applications?${nav.query}`]: page(five, { current_page: 2, last_page: 3, total: 45 }),
      "GET /api/applications?q=%E9%9D%92%E7%A9%BA&status=offered&sort=company_name": page([]),
    });
    await screen.findByText("会社1");
    expect(calls(`GET /api/applications?${nav.query}`)).toHaveLength(1);
    expect(screen.getByLabelText("会社名か職種")).toHaveValue("青空");
    expect(screen.getByLabelText("状態")).toHaveValue("closed");
    expect(screen.getByLabelText("並べ替え")).toHaveValue("company_name");

    await actor.selectOptions(screen.getByLabelText("状態"), "内定");

    expect(nav.push).toHaveBeenLastCalledWith(
      "/applications?q=%E9%9D%92%E7%A9%BA&status=offered&sort=company_name",
    );
  });

  it("検索は送信したときに行い、初期値の条件はURLに書かない", async () => {
    const { actor } = setup({
      "GET /api/applications": page(five),
      "GET /api/applications?q=C%2B%2B+%26": page([]),
    });
    await screen.findByText("会社1");

    await actor.type(screen.getByLabelText("会社名か職種"), " C++ & ");
    expect(nav.push).not.toHaveBeenCalled();
    await actor.keyboard("{Enter}");

    expect(nav.push).toHaveBeenCalledExactlyOnceWith("/applications?q=C%2B%2B+%26");
    expect(await screen.findByText("条件に合う応募先はありません。")).toBeInTheDocument();
  });

  it("ページを移れる。端では片方だけ押せる", async () => {
    setup({
      "GET /api/applications": page(five, { last_page: 2, total: 25 }),
      "GET /api/applications?page=2": page(five, { current_page: 2, last_page: 2, total: 25 }),
    });

    expect(await screen.findByText("1 / 2ページ")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "前へ" })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "次へ" })).toHaveAttribute("href", "/applications?page=2");
    act(() => nav.push("/applications?page=2"));

    expect(await screen.findByText("2 / 2ページ")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "前へ" })).toHaveAttribute("href", "/applications");
    expect(screen.queryByRole("link", { name: "次へ" })).not.toBeInTheDocument();
  });

  it("削除などでページが減っていたら、最後のページへ案内する", async () => {
    nav.query = "page=3";
    setup({ "GET /api/applications?page=3": page([], { current_page: 3, last_page: 2, total: 25 }) });

    expect(await screen.findByRole("link", { name: "最後のページを見る" })).toHaveAttribute("href", "/applications?page=2");
  });

  it("1件もなければ、追加へ案内する", async () => {
    setup({ "GET /api/applications": page([]) });

    expect(await screen.findByText(/まだ応募先がありません/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "応募先の追加" })).toHaveAttribute("href", "/applications/new");
  });

  it("読み込めなければ、再試行できる", async () => {
    const { routes, actor } = setup({ "GET /api/applications": new TypeError() });
    const retry = await screen.findByRole("button", { name: "再試行" });

    routes["GET /api/applications"] = page(five);
    await actor.click(retry);

    expect(await screen.findByText("会社1")).toBeInTheDocument();
  });
});

describe("比較の選択", () => {
  const compare = () => screen.getByRole("button", { name: /件を比較/ });

  it("2件から比較でき、4件選ぶと残りは選べない", async () => {
    const { actor } = setup({ "GET /api/applications": page(five) });
    await screen.findByText("会社1");
    const box = (id: number) => screen.getByRole("checkbox", { name: `会社${id}を比較に追加` });

    expect(compare()).toBeDisabled();
    await actor.click(box(3));
    expect(compare()).toBeDisabled();
    await actor.click(box(1));
    expect(compare()).toBeEnabled();
    await actor.click(box(2));
    await actor.click(box(4));
    expect(box(5)).toBeDisabled();
    expect(box(4)).toBeEnabled();

    await actor.click(box(2));
    expect(box(5)).toBeEnabled();
    await actor.click(compare());
    expect(nav.push).toHaveBeenLastCalledWith("/applications/compare?ids=3,1,4");
  });

  it("絞り込みで見えなくなっても選択は残り、まとめて外せる", async () => {
    const { actor } = setup({
      "GET /api/applications": page(five),
      "GET /api/applications?status=closed": page([]),
    });
    await screen.findByText("会社1");
    await actor.click(screen.getByRole("checkbox", { name: "会社1を比較に追加" }));
    await actor.click(screen.getByRole("checkbox", { name: "会社2を比較に追加" }));

    await actor.selectOptions(screen.getByLabelText("状態"), "終了");
    await screen.findByText("条件に合う応募先はありません。");
    expect(compare()).toHaveTextContent("選んだ2件を比較");

    await actor.click(screen.getByRole("button", { name: "選択を外す" }));
    await waitFor(() => expect(compare()).toBeDisabled());
  });
});
