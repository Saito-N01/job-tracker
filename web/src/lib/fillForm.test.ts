import { expect, it } from "vitest";
import { jobPosting } from "@/test/jobPosting";
import { fillForm } from "./fillForm";

function setup() {
  const form = document.createElement("form");
  form.innerHTML = Object.keys(jobPosting())
    .map((name) =>
      name === "work_style"
        ? `<select name="${name}"><option value=""></option><option value="hybrid"></option><option value="remote"></option></select>`
        : `<input name="${name}">`,
    )
    .join("");
  const previous = new Map<string, string>();
  return {
    fill: (values: Parameters<typeof jobPosting>[0]) => fillForm(form, jobPosting(values), previous),
    type: (name: string, value: string) => void ((form.elements.namedItem(name) as HTMLInputElement).value = value),
    values: () => Object.fromEntries([...new FormData(form)].filter(([, value]) => value !== "")),
  };
}

it("空の欄に入れ、本人が入力した欄は変えない", () => {
  const { fill, type, values } = setup();
  type("company_name", "自分で入力");
  type("location", "東京");

  const result = fill({ company_name: "青空", position: "SE", work_style: "hybrid", overtime_hours: 0 });

  expect(values()).toEqual({
    company_name: "自分で入力", location: "東京", position: "SE", work_style: "hybrid", overtime_hours: "0",
  });
  expect(result.filled).toEqual(["position", "work_style", "overtime_hours"]);
  expect(result.kept).toEqual(["company_name"]);
  // 本人が入力した勤務地は、求人に書かれていなくても「見つからなかった」と言わない。
  expect(result.missing).toEqual([
    "employee_count", "salary_min", "salary_max", "employment_type", "annual_holidays", "tech_stack",
  ]);
});

it("2件目では、前回入れて直していない欄を入れ替え、書かれていない欄は空に戻す", () => {
  const { fill, type, values } = setup();
  fill({ company_name: "A社", salary_min: 400, location: "東京", work_style: "remote", position: "SE" });
  type("location", "大阪");
  type("position", "");

  const result = fill({ company_name: "B社", location: "福岡", position: "PG" });

  expect(values()).toEqual({ company_name: "B社", location: "大阪", position: "PG" });
  expect(result.filled).toEqual(["company_name", "position"]);
  expect(result.kept).toEqual(["location"]);
  expect(result.missing).toContain("salary_min");
});

it("空に戻した後に本人が入力した値は、3件目でも変えない", () => {
  const { fill, type, values } = setup();
  fill({ salary_min: 400, position: "SE" });
  fill({ position: "PG" });
  type("salary_min", "400");
  fill({ salary_min: 500, position: "PM" });

  expect(values()).toEqual({ salary_min: "400", position: "PM" });
});

it("一度直した値は、前にAIが入れた値と同じに戻しても、本人の入力として残す", () => {
  const { fill, type, values } = setup();
  fill({ salary_min: 400 });
  type("salary_min", "500");
  fill({ salary_min: 450 });
  type("salary_min", "400");
  fill({ salary_min: 600 });

  expect(values()).toEqual({ salary_min: "400" });
});

it("1項目も見つからなければ、入っている値を消さない", () => {
  const { fill, values } = setup();
  fill({ company_name: "A社", salary_min: 400 });

  expect(fill({}).filled).toEqual([]);
  expect(values()).toEqual({ company_name: "A社", salary_min: "400" });

  fill({ company_name: "B社" });
  expect(values()).toEqual({ company_name: "B社" });
});
