import { render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { schedule } from "@/test/application";
import { mockApi } from "@/test/mockApi";
import { Home } from "./Home";

// 日付だけを止める。通信の待ち時間は止めない。
beforeEach(() => vi.useFakeTimers({ toFake: ["Date"], now: new Date("2027-01-05T01:00:00Z") }));
afterEach(() => vi.useRealTimers());

const counts = { considering: 1, screening: 2, interviewing: 0, offered: 0, closed: 12 };

it("7日以内の予定を、残りの日数と一緒に出す", async () => {
  mockApi({
    "GET /api/home": {
      body: { upcoming: [{ ...schedule(), company_name: "青空システム", status: "interviewing" }], counts },
    },
  });
  render(<Home />);
  const row = (await screen.findByRole("link", { name: "青空システム" })).closest("tr")!;
  expect(within(row).getAllByRole("cell").map((cell) => cell.textContent)).toEqual([
    "1/8(金) 10:00", "あと3日", "一次面接", "青空システム", "面接",
  ]);
  expect(within(row).getByRole("link")).toHaveAttribute("href", "/applications/8");
});

it("状態ごとの件数から、その状態で絞り込んだ一覧へ移れる", async () => {
  mockApi({ "GET /api/home": { body: { upcoming: [], counts } } });
  render(<Home />);
  expect(await screen.findByText("7日以内の予定はありません。")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "カレンダー連携" })).toHaveAttribute("href", "/calendar");
  const list = screen.getByRole("list", { name: "状態ごとの件数" });
  expect(within(list).getAllByRole("link").map((link) => [link.textContent, link.getAttribute("href")])).toEqual([
    ["検討中1件", "/applications?status=considering"],
    ["書類選考2件", "/applications?status=screening"],
    ["面接0件", "/applications?status=interviewing"],
    ["内定0件", "/applications?status=offered"],
    ["終了12件", "/applications?status=closed"],
  ]);
});

it("読み込めなければ、理由と再試行を出す", async () => {
  mockApi({ "GET /api/home": new Error("offline") });
  render(<Home />);
  expect(await screen.findByRole("button", { name: "再試行" })).toBeInTheDocument();
});
