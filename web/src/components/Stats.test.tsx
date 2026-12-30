import { render, screen, within } from "@testing-library/react";
import { expect, it } from "vitest";
import { mockApi } from "@/test/mockApi";
import { Stats } from "./Stats";

const none = { passed: 0, failed: 0, rate: null };
const card = (name: string) => screen.getByRole("region", { name });

function setup(body: object) {
  mockApi({ "GET /api/stats": { body } });
  render(<Stats />);
}

it("通過率と件数を並べる。数える応募がなければ - にする", async () => {
  setup({
    screening: { passed: 2, failed: 1, rate: 67 },
    interviewing: none,
    rows: [
      { id: 1, company_name: "青空システム", status: "interviewing", closed_reason: null, reached_status: "interviewing", screening: "passed", interviewing: "pending" },
      { id: 2, company_name: "見送り社", status: "closed", closed_reason: "withdrawn", reached_status: "considering", screening: "excluded", interviewing: "excluded" },
      { id: 3, company_name: "不合格社", status: "closed", closed_reason: "rejected", reached_status: "screening", screening: "failed", interviewing: "excluded" },
    ],
  });
  expect(await screen.findByRole("region", { name: "書類の通過率" })).toHaveTextContent("67%");
  expect(card("書類の通過率")).toHaveTextContent("2 / 3件");
  expect(card("面接の通過率")).toHaveTextContent("-");
  expect(card("面接の通過率")).toHaveTextContent("0 / 0件");

  const rows = screen.getAllByRole("row").slice(1);
  expect(rows.map((row) => within(row).getAllByRole("cell").map((cell) => cell.textContent))).toEqual([
    ["青空システム", "面接", "通過", "結果待ち"],
    ["見送り社", "終了 応募見送り", "対象外", "対象外"],
    ["不合格社", "終了 不合格", "不通過", "対象外"],
  ]);
  expect(screen.getByRole("link", { name: "青空システム" })).toHaveAttribute("href", "/applications/1");
});

it("通過率が0%なら、- ではなく 0% と出す", async () => {
  setup({ screening: { passed: 0, failed: 2, rate: 0 }, interviewing: none, rows: [] });
  expect(await screen.findByRole("region", { name: "書類の通過率" })).toHaveTextContent("0%");
  expect(screen.getByText("まだ応募先がありません。")).toBeInTheDocument();
});
