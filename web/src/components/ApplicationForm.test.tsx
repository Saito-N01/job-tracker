import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import type { Application } from "@/lib/types";
import { application } from "@/test/application";
import { mockApi } from "@/test/mockApi";
import { ApplicationForm } from "./ApplicationForm";

function setup(routes: Parameters<typeof mockApi>[0], initial?: Application) {
  const mock = mockApi(routes);
  const onSaved = vi.fn();
  render(<ApplicationForm initial={initial} onSaved={onSaved} />);
  const sent = (key: string) => mock.calls(key).map(([, init]) => JSON.parse(init!.body as string));
  return { ...mock, onSaved, sent, actor: userEvent.setup(), details: document.querySelector("details")! };
}
const label = (text: string | RegExp) => screen.getByLabelText(text);
const saved = application({ id: 8 });

it("登録: 空欄は null、数字は数値で送る。全角の数字と桁区切りも読む", async () => {
  const { actor, sent, onSaved, details } = setup({ "POST /api/applications": { status: 201, body: { data: saved } } });
  expect(details.open).toBe(false);

  await actor.type(label(/^会社名/), "青空");
  await actor.type(label(/^職種/), "SE");
  await actor.selectOptions(label("状態"), "書類選考");
  await actor.click(screen.getByText("求人の詳細（任意）"));
  await actor.type(label("従業員数（名）"), "1,200");
  await actor.type(label("年収の下限（万円）"), "４００");
  await actor.type(label("年間休日（日）"), "0");
  await actor.selectOptions(label("働き方"), "出社");
  await actor.selectOptions(label("志望度"), "4");
  await actor.click(screen.getByRole("button", { name: "登録する" }));

  await waitFor(() => expect(onSaved).toHaveBeenCalledExactlyOnceWith(saved));
  expect(sent("POST /api/applications")).toEqual([{
    company_name: "青空", position: "SE", status: "screening", source: null, job_url: null,
    employee_count: 1200, salary_min: 400, salary_max: null, location: null, work_style: "onsite",
    employment_type: null, annual_holidays: 0, overtime_hours: null, interest_level: 4,
    tech_stack: null, pros: null, cons: null, memo: null,
  }]);
});

it("数字でない入力は、未入力として捨てずにそのまま送り、サーバーの判断に任せる", async () => {
  const { actor, sent } = setup({
    "POST /api/applications": { status: 422, body: { errors: { salary_min: ["年収の下限は整数で入力してください。"] } } },
  });
  await actor.click(screen.getByText("求人の詳細（任意）"));
  await actor.type(label("年収の下限（万円）"), "4百");
  await actor.click(screen.getByRole("button", { name: "登録する" }));

  await waitFor(() => expect(label("年収の下限（万円）")).toBeInvalid());
  expect(sent("POST /api/applications")[0].salary_min).toBe("4百");
});

it.each([
  ["1,200", 1200],
  ["１０，０００，０００", 10000000],
  ["4,5", "4,5"],
  ["1,20", "1,20"],
  ["1200,000", "1200,000"],
  [",400", ",400"],
])("桁区切りは正しい位置だけ読み替え、打ち間違いを別の数にしない: %s", async (text, expected) => {
  const { actor, sent, onSaved } = setup({ "POST /api/applications": { status: 201, body: { data: saved } } });
  await actor.click(screen.getByText("求人の詳細（任意）"));
  await actor.type(label("従業員数（名）"), text);
  await actor.click(screen.getByRole("button", { name: "登録する" }));

  await waitFor(() => expect(onSaved).toHaveBeenCalledOnce());
  expect(sent("POST /api/applications")[0].employee_count).toBe(expected);
});

it("422は項目の下に出し、詳細の項目なら開いて、最初の誤りに移る", async () => {
  const { actor, details, onSaved } = setup({
    "POST /api/applications": { status: 422, body: { errors: { salary_max: ["下限以上にしてください。"], cons: ["長すぎます。"] } } },
  });
  await actor.type(label(/^会社名/), "青空");
  expect(details.open).toBe(false);
  await actor.click(screen.getByRole("button", { name: "登録する" }));

  await waitFor(() => expect(details.open).toBe(true));
  expect(label("年収の上限（万円）")).toHaveAccessibleDescription("下限以上にしてください。");
  await waitFor(() => expect(label("年収の上限（万円）")).toHaveFocus());
  expect(label("気になる点")).toBeInvalid();
  expect(label(/^会社名/)).toHaveValue("青空");
  expect(onSaved).not.toHaveBeenCalled();
});

it("通信に失敗しても入力が残り、送信中は二度押しできない", async () => {
  const { actor, routes, onSaved } = setup({ "POST /api/applications": new TypeError() });
  await actor.type(label(/^会社名/), "青空");
  const button = screen.getByRole("button", { name: "登録する" });
  await actor.click(button);
  expect(await screen.findByRole("alert")).toHaveTextContent("通信できませんでした");
  expect(label(/^会社名/)).toHaveValue("青空");
  expect(button).toBeEnabled();

  const base = fetch;
  let finish = () => {};
  vi.stubGlobal("fetch", async (path: string, init?: RequestInit) => {
    await new Promise<void>((resolve) => (finish = resolve));
    return base(path, init);
  });
  routes["POST /api/applications"] = { status: 201, body: { data: saved } };
  await actor.click(button);
  expect(button).toBeDisabled();
  finish();
  await waitFor(() => expect(onSaved).toHaveBeenCalledOnce());
});

it("上限などの理由は、そのまま伝える", async () => {
  const { actor } = setup({
    "POST /api/applications": { status: 422, body: { message: "デモで登録できる応募先は100件までです。" } },
  });
  await actor.click(screen.getByRole("button", { name: "登録する" }));

  expect(await screen.findByRole("alert")).toHaveTextContent("100件までです。");
});

it("編集: 今の内容が入り、変えた項目だけを送る。消した項目は null", async () => {
  const initial = application({ id: 8, salary_min: 400, work_style: "remote", interest_level: 3, memo: "A\nB" });
  const { actor, sent, onSaved, details } = setup({ "PATCH /api/applications/8": { body: { data: saved } } }, initial);
  expect(details.open).toBe(true);
  expect(screen.queryByLabelText("状態")).not.toBeInTheDocument();
  expect(label("働き方")).toHaveValue("remote");
  expect(label("メモ")).toHaveValue("A\nB");

  await actor.clear(label("年収の下限（万円）"));
  await actor.type(label("勤務地"), "東京");
  await actor.click(screen.getByRole("button", { name: "保存する" }));

  await waitFor(() => expect(onSaved).toHaveBeenCalledOnce());
  expect(sent("PATCH /api/applications/8")).toEqual([{ salary_min: null, location: "東京" }]);
});

it("書きかけのまま閉じようとしたら、確認する", async () => {
  const { actor } = setup({});
  const leave = () => {
    const event = new Event("beforeunload", { cancelable: true });
    window.dispatchEvent(event);
    return event.defaultPrevented;
  };
  expect(leave()).toBe(false);
  await actor.type(label(/^会社名/), "青空");
  expect(leave()).toBe(true);
});
