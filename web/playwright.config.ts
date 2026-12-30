import { defineConfig, devices } from "@playwright/test";

/** Docker Compose で動いているアプリ全体を、本物のブラウザで操作する。先に起動しておくこと。 */
export default defineConfig({
  testDir: "e2e",
  // 開発用サーバーは、初めて開く画面をその場でビルドするため、長めに待つ。
  timeout: 120_000,
  expect: { timeout: 20_000 },
  // 自動の再実行はしない。やり直して通ると、時々起きる不具合を見逃す。
  retries: 0,
  forbidOnly: !!process.env.CI,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  use: {
    ...devices["Desktop Chrome"],
    baseURL: "http://localhost:8080",
    locale: "ja-JP",
    timezoneId: "Asia/Tokyo",
    trace: "retain-on-failure",
  },
});
