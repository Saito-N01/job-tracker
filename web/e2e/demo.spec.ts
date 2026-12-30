import { expect, test } from "@playwright/test";

// 移る前の画面も隠れて残る。getByRole は隠れた要素を除くため、これだけで探す。
test("デモで、応募の登録から状態の変更、取り消し、比較までできる", async ({ page }) => {
  await test.step("デモを始めると、予定の入ったホームが開く", async () => {
    await page.goto("/login");
    await page.getByRole("button", { name: /デモを試す/ }).click();
    await expect(page.getByRole("heading", { name: "ホーム", level: 1 })).toBeVisible();
    // 見出しの行と、1件以上の予定
    await expect(page.getByRole("row").nth(1)).toBeVisible();
  });

  await test.step("応募先を登録する", async () => {
    await page.getByRole("link", { name: "応募先の追加" }).click();
    await page.getByRole("textbox", { name: /^会社名/ }).fill("E2E株式会社");
    await page.getByRole("textbox", { name: /^職種/ }).fill("バックエンドエンジニア");
    await page.getByRole("button", { name: "登録する" }).click();
    // 登録すると一覧に移る。そこから詳細を開く。
    await page.getByRole("link", { name: "E2E株式会社" }).click();
    await expect(page.getByRole("heading", { name: "E2E株式会社", level: 1 })).toBeVisible();
  });

  const current = page.getByRole("list", { name: "選考の進み具合" }).locator("[aria-current=step]");
  const history = page.getByRole("list", { name: "状態の履歴" }).getByRole("listitem");

  await test.step("状態を進め、取り消す", async () => {
    await expect(current).toHaveText("検討");
    await page.getByRole("button", { name: "書類選考へ進める" }).click();
    await expect(current).toHaveText("書類");
    await expect(history).toHaveCount(2);

    await page.getByRole("button", { name: "直前の変更を取り消す" }).click();
    await expect(current).toHaveText("検討");
    // 取り消した変更も、履歴には残る。
    await expect(history).toHaveCount(2);
    await expect(history.first()).toContainText("取り消し済み");
  });

  await test.step("2件を選んで比較する", async () => {
    await page.getByRole("link", { name: "応募先", exact: true }).click();
    await page.getByRole("checkbox", { name: "E2E株式会社を比較に追加" }).check();
    await page.getByRole("checkbox", { name: "みなとシステムズ株式会社を比較に追加" }).check();
    await page.getByRole("button", { name: "選んだ2件を比較" }).click();
    await expect(page.getByRole("heading", { name: "求人の比較" })).toBeVisible();
    await expect(page.getByRole("columnheader")).toHaveText(["E2E株式会社", "みなとシステムズ株式会社"]);
  });
});
