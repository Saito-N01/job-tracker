import { render, screen, within } from "@testing-library/react";
import { expect, it } from "vitest";
import type { Application } from "@/lib/types";
import { application } from "@/test/application";
import { mockApi } from "@/test/mockApi";
import { Comparison } from "./Comparison";

const GET = "GET /api/applications/compare?ids=1%2C2";

function setup(...data: Application[]) {
  mockApi({ [GET]: { body: { data } } });
  render(<Comparison ids="1,2" />);
}
const cells = (label: string) => {
  const row = screen.getByRole("rowheader", { name: label }).closest("tr")!;
  return within(row).getAllByRole("cell");
};
const bests = (label: string) => cells(label).map((cell) => cell.hasAttribute("data-best"));

it("設計書の順に項目を並べ、選んだ応募先を横に並べる", async () => {
  setup(
    application({ id: 1, company_name: "青空システム", employee_count: 1200, interest_level: 4 }),
    application({ id: 2, company_name: "見送り社", status: "closed", closed_reason: "withdrawn", reached_status: "considering" }),
  );
  expect(await screen.findByRole("link", { name: "青空システム" })).toHaveAttribute("href", "/applications/1");
  expect(screen.getAllByRole("rowheader").map((header) => header.textContent)).toEqual([
    "職種", "従業員数", "年収", "勤務地", "働き方", "雇用形態", "年間休日", "平均残業時間",
    "使用技術", "志望度", "良い点", "気になる点", "状態",
  ]);
  expect(screen.getByText(/色の付いた欄/)).toBeInTheDocument();
  expect(cells("従業員数").map((cell) => cell.textContent)).toEqual(["1,200名", "-"]);
  expect(cells("状態").map((cell) => cell.textContent)).toEqual(["書類選考", "終了 応募見送り"]);
});

it("最も良い値だけを強調する。同じ値なら両方、未入力は強調しない", async () => {
  setup(
    application({ id: 1, salary_min: 400, salary_max: 600, annual_holidays: 125, overtime_hours: 0 }),
    application({ id: 2, company_name: "二番社", salary_min: 500, salary_max: 550, annual_holidays: 125, overtime_hours: 10 }),
  );
  await screen.findByRole("link", { name: "青空システム" });
  expect(bests("年収")).toEqual([true, false]);
  expect(bests("年間休日")).toEqual([true, true]);
  expect(bests("平均残業時間")).toEqual([true, false]);
  expect(bests("職種")).toEqual([false, false]);
  expect(within(cells("平均残業時間")[0]).getByText("最良")).toBeInTheDocument();
});

it("比べる値が2件なければ、どれも強調しない", async () => {
  setup(application({ id: 1, salary_max: 600 }), application({ id: 2, company_name: "二番社" }));
  await screen.findByRole("link", { name: "青空システム" });
  expect(bests("年収")).toEqual([false, false]);
  expect(bests("年間休日")).toEqual([false, false]);
});

it("選んだ応募先が削除されていたら、選び直し方を案内する", async () => {
  mockApi({ [GET]: { status: 404, body: { message: "見つかりませんでした。" } } });
  render(<Comparison ids="1,2" />);
  expect(await screen.findByRole("alert")).toHaveTextContent("見つかりませんでした。");
  expect(
    screen.getByText(/一覧で選び直してください。前の選択が残っていれば、先に「選択を外す」を押してください。/),
  ).toBeInTheDocument();
  expect(screen.queryByText(/色の付いた欄/)).not.toBeInTheDocument();
  expect(screen.getByRole("link", { name: "応募先の一覧へ" })).toHaveAttribute("href", "/applications");
});

it("URLの指定が正しくなければ、APIの理由を出す", async () => {
  mockApi({
    "GET /api/applications/compare?ids=": {
      status: 422,
      body: { message: "x", errors: { ids: ["比較する応募先を2〜4件選んでください。"] } },
    },
  });
  render(<Comparison ids="" />);
  expect(await screen.findByRole("alert")).toHaveTextContent("比較する応募先を2〜4件選んでください。");
});
