import { Activity } from "react";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it, vi } from "vitest";
import { application } from "@/test/application";
import { jobPosting } from "@/test/jobPosting";
import { mockApi } from "@/test/mockApi";
import { NewApplication } from "./NewApplication";

const push = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
beforeEach(() => push.mockClear());

const CONFIG = "GET /api/config";
const EXTRACT = "POST /api/job-postings/extract";
const SAVE = "POST /api/applications";
const found = (values: Parameters<typeof jobPosting>[0]) => ({ body: { data: jobPosting(values) } });

const label = (text: string | RegExp) => screen.getByLabelText<HTMLInputElement>(text);
const readButton = () => screen.getByRole("button", { name: /^読み取/ });
const status = () => screen.getByRole("status");

function setup(routes: Parameters<typeof mockApi>[0]) {
  const mock = mockApi({
    [CONFIG]: { body: { job_posting_import_enabled: true } },
    [SAVE]: { status: 201, body: { data: application({ id: 8 }) } },
    ...routes,
  });
  const screenWith = (mode: "visible" | "hidden") => <Activity mode={mode}><NewApplication /></Activity>;
  const { rerender } = render(screenWith("visible"));
  return {
    ...mock,
    actor: userEvent.setup(),
    show: (mode: "visible" | "hidden") => rerender(screenWith(mode)),
    sent: (key: string) => mock.calls(key).map(([, init]) => JSON.parse(init!.body as string)),
  };
}

async function read(actor: ReturnType<typeof userEvent.setup>, text = "求人の文章") {
  const box = await screen.findByLabelText("求人ページの文章を貼り付け");
  await actor.clear(box);
  await actor.click(box);
  await actor.paste(text);
  await actor.click(readButton());
}

/** 読み取りの応答だけを、finish を呼ぶまで待たせる。 */
function holdExtract() {
  const base = fetch;
  let finish = () => {};
  let done = Promise.resolve();
  vi.stubGlobal("fetch", async (path: string, init?: RequestInit) => {
    if (path !== "/api/job-postings/extract") return base(path, init);
    await new Promise<void>((resolve) => (finish = resolve));
    return base(path, init);
  });
  return async () => {
    finish();
    // 応答を読み、画面に反映する機会を与える。
    done = new Promise((resolve) => setTimeout(resolve, 30));
    await done;
  };
}

it("読み取った値を入れ、直してから登録できる。貼った文章は登録に含めない", async () => {
  const { actor, sent } = setup({
    [EXTRACT]: found({
      company_name: "青空", position: "SE", salary_min: 400, salary_max: 600, work_style: "hybrid",
      employment_type: "full_time", annual_holidays: 125, overtime_hours: 0, tech_stack: "PHP、Laravel",
    }),
  });
  await read(actor, "青空の求人");

  await waitFor(() => expect(label(/^会社名/)).toHaveValue("青空"));
  expect(sent(EXTRACT)).toEqual([{ text: "青空の求人" }]);
  expect(document.querySelectorAll("details")[0].open).toBe(true);
  expect(status()).toHaveTextContent("9項目を入力しました。求人と見比べてから登録してください。");
  expect(status()).toHaveTextContent("見つからなかった項目: 従業員数、勤務地");
  expect(status()).not.toHaveTextContent("変えなかった項目");

  await actor.clear(label("年収の下限（万円）"));
  await actor.type(label("年収の下限（万円）"), "450");
  await actor.click(screen.getByRole("button", { name: "登録する" }));

  await waitFor(() => expect(push).toHaveBeenCalledExactlyOnceWith("/applications"));
  expect(sent(SAVE)).toEqual([{
    company_name: "青空", position: "SE", status: "considering", source: null, job_url: null,
    employee_count: null, salary_min: 450, salary_max: 600, location: null, work_style: "hybrid",
    employment_type: "full_time", annual_holidays: 125, overtime_hours: 0, interest_level: null,
    tech_stack: "PHP、Laravel", pros: null, cons: null, memo: null,
  }]);
  // 登録したら、貼った文章も消えて、次の入力を始められる。
  expect(await screen.findByLabelText("求人ページの文章を貼り付け")).toHaveValue("");
  expect(label(/^会社名/)).toHaveValue("");
});

it("読み取り中は二度押しできず、その間に入力した値は変えない", async () => {
  const { actor, calls } = setup({ [EXTRACT]: found({ company_name: "青空", position: "SE" }) });
  await screen.findByLabelText("求人ページの文章を貼り付け");
  const finish = holdExtract();
  await read(actor);

  expect(readButton()).toBeDisabled();
  expect(readButton()).toHaveTextContent("読み取り中…");
  await actor.type(label(/^会社名/), "自分で入力");
  await finish();

  await waitFor(() => expect(label(/^職種/)).toHaveValue("SE"));
  expect(label(/^会社名/)).toHaveValue("自分で入力");
  expect(status()).toHaveTextContent("入力済みのため変えなかった項目: 会社名");
  expect(calls(EXTRACT)).toHaveLength(1);
  expect(readButton()).toBeEnabled();
});

it("続けて別の求人を読むと、前の求人の値が残らない", async () => {
  const { actor, routes } = setup({ [EXTRACT]: found({ company_name: "A社", annual_holidays: 125 }) });
  await read(actor);
  await waitFor(() => expect(label("年間休日（日）")).toHaveValue("125"));

  routes[EXTRACT] = found({ company_name: "B社" });
  await read(actor, "B社の求人");

  await waitFor(() => expect(label(/^会社名/)).toHaveValue("B社"));
  expect(label("年間休日（日）")).toHaveValue("");
});

it("1項目も見つからなければ、その理由を伝え、入っている値を残す", async () => {
  const { actor, routes } = setup({ [EXTRACT]: found({ company_name: "A社" }) });
  await read(actor);
  await waitFor(() => expect(label(/^会社名/)).toHaveValue("A社"));

  routes[EXTRACT] = found({});
  await read(actor, "こんにちは");

  await waitFor(() => expect(status()).toHaveTextContent(
    "求人の情報が見つかりませんでした。文章を確かめるか、下の欄に入力してください。",
  ));
  expect(status()).not.toHaveTextContent("見つからなかった項目");
  expect(label(/^会社名/)).toHaveValue("A社");
});

it.each([429, 503])("%i の理由をそのまま出し、貼った文章と前の値を残す", async (code) => {
  const { actor, routes } = setup({ [EXTRACT]: found({ company_name: "A社" }) });
  await read(actor);
  await waitFor(() => expect(label(/^会社名/)).toHaveValue("A社"));

  routes[EXTRACT] = { status: code, body: { message: "x", user_message: "デモで読み取れるのは3回までです。" } };
  await read(actor, "2件目");

  expect(await screen.findByRole("alert")).toHaveTextContent("デモで読み取れるのは3回までです。");
  expect(status()).toBeEmptyDOMElement();
  expect(label("求人ページの文章を貼り付け")).toHaveValue("2件目");
  expect(label(/^会社名/)).toHaveValue("A社");
});

it("長すぎる文章を黙って切り捨てず、理由を欄の下に出す", async () => {
  const { actor, sent } = setup({
    [EXTRACT]: { status: 422, body: { errors: { text: ["文章は20000文字以内で入力してください。"] } } },
  });
  await read(actor, "あ".repeat(20001));

  await waitFor(() => expect(label("求人ページの文章を貼り付け")).toBeInvalid());
  expect(sent(EXTRACT)[0].text).toHaveLength(20001);
  expect(label("求人ページの文章を貼り付け")).toHaveAccessibleDescription(/20000文字以内/);
});

it("登録した後に届いた結果は、次の入力欄に入れない", async () => {
  const { actor } = setup({ [EXTRACT]: found({ company_name: "青空" }) });
  await screen.findByLabelText("求人ページの文章を貼り付け");
  const finish = holdExtract();
  await read(actor);
  await actor.type(label(/^会社名/), "先に登録");
  await actor.click(screen.getByRole("button", { name: "登録する" }));
  await waitFor(() => expect(label(/^会社名/)).toHaveValue(""));

  await finish();

  expect(label(/^会社名/)).toHaveValue("");
  expect(status()).toBeEmptyDOMElement();
});

it("画面を離れた後に届いた結果は使わない", async () => {
  const { actor, show } = setup({ [EXTRACT]: found({ company_name: "青空" }) });
  await screen.findByLabelText("求人ページの文章を貼り付け");
  const finish = holdExtract();
  await read(actor);

  show("hidden");
  await finish();
  show("visible");

  await waitFor(() => expect(readButton()).toBeEnabled());
  expect(label(/^会社名/)).toHaveValue("");
  expect(status()).toBeEmptyDOMElement();
});

it("値が入ったら、離れる前に確認する", async () => {
  const { actor } = setup({ [EXTRACT]: found({ company_name: "青空" }) });
  const stops = () => !window.dispatchEvent(new Event("beforeunload", { cancelable: true }));
  await screen.findByLabelText("求人ページの文章を貼り付け");
  expect(stops()).toBe(false);

  await read(actor);

  await waitFor(() => expect(stops()).toBe(true));
});

it.each([
  ["使えない環境", { body: { job_posting_import_enabled: false } }],
  ["設定を読めないとき", new TypeError()],
])("%sでは欄を出さず、手での登録はできる", async (_, config) => {
  const { actor, calls, sent } = setup({ [CONFIG]: config });
  await waitFor(() => expect(calls(CONFIG)).toHaveLength(1));
  await actor.type(label(/^会社名/), "青空");
  await actor.click(screen.getByRole("button", { name: "登録する" }));

  await waitFor(() => expect(push).toHaveBeenCalledOnce());
  expect(sent(SAVE)[0].company_name).toBe("青空");
  expect(screen.queryByLabelText("求人ページの文章を貼り付け")).not.toBeInTheDocument();
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});
