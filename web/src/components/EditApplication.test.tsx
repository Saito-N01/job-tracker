import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it, vi } from "vitest";
import { application } from "@/test/application";
import { mockApi } from "@/test/mockApi";
import { EditApplication } from "./EditApplication";
import { NewApplication } from "./NewApplication";

const push = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, bfcacheId: "a" }),
}));
beforeEach(() => push.mockClear());

it("編集中にタブへ戻って取り直しても、入力した内容を消さない", async () => {
  const { routes, calls } = mockApi({ "GET /api/applications/8": { body: { data: application({ id: 8 }) } } });
  render(<EditApplication id="8" />);
  const company = await screen.findByLabelText(/^会社名/);
  await userEvent.type(company, "改");

  routes["GET /api/applications/8"] = { body: { data: application({ id: 8, company_name: "別", updated_at: "2027-02-01T00:00:00Z" }) } };
  act(() => void document.dispatchEvent(new Event("visibilitychange")));
  await waitFor(() => expect(calls("GET /api/applications/8")).toHaveLength(2));

  expect(screen.getByLabelText(/^会社名/)).toHaveValue("青空システム改");
});

it("保存した後に戻って元の値に直しても、その変更を送る", async () => {
  const { routes, calls } = mockApi({
    "GET /api/applications/8": { body: { data: application({ id: 8, location: "東京" }) } },
    "PATCH /api/applications/8": () => {
      const reply = { body: { data: application({ id: 8, location: "大阪" }) } };
      routes["GET /api/applications/8"] = reply;
      return reply;
    },
  });
  render(<EditApplication id="8" />);
  const save = async (from: string, to: string) => {
    await waitFor(() => expect(screen.getByLabelText("勤務地")).toHaveValue(from));
    await userEvent.clear(screen.getByLabelText("勤務地"));
    await userEvent.type(screen.getByLabelText("勤務地"), to);
    await userEvent.click(screen.getByRole("button", { name: "保存する" }));
  };

  await save("東京", "大阪");
  await waitFor(() => expect(push).toHaveBeenCalledExactlyOnceWith("/applications/8"));
  await save("大阪", "東京");

  await waitFor(() => expect(push).toHaveBeenCalledTimes(2));
  expect(calls("PATCH /api/applications/8").map(([, init]) => init!.body)).toEqual([
    JSON.stringify({ location: "大阪" }),
    JSON.stringify({ location: "東京" }),
  ]);
});

it("存在しない応募なら、理由を出す", async () => {
  mockApi({ "GET /api/applications/8": { status: 404, body: { message: "見つかりませんでした。" } } });
  render(<EditApplication id="8" />);

  expect(await screen.findByRole("alert")).toHaveTextContent("見つかりませんでした。");
});

it("登録したら一覧に移り、戻ってきても同じ内容が残らない", async () => {
  mockApi({
    "GET /api/config": { body: { job_posting_import_enabled: false } },
    "POST /api/applications": { status: 201, body: { data: application() } },
  });
  render(<NewApplication />);
  await userEvent.type(screen.getByLabelText(/^会社名/), "青空");
  await userEvent.click(screen.getByRole("button", { name: "登録する" }));

  await waitFor(() => expect(push).toHaveBeenCalledExactlyOnceWith("/applications"));
  expect(screen.getByLabelText(/^会社名/)).toHaveValue("");
});
