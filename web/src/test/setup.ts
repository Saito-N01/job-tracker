import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach, beforeEach, expect, vi } from "vitest";
import { takeUnexpectedCalls } from "./mockApi";

// 今年かどうかで表示が変わるため、テストの「今日」を決めておく。日付だけを止め、時間の待ちは止めない。
beforeEach(() => vi.useFakeTimers({ toFake: ["Date"], now: new Date("2027-01-05T01:00:00Z") }));

afterEach(() => {
  vi.useRealTimers();
  cleanup();
  document.cookie = "XSRF-TOKEN=; max-age=0; path=/";
  window.history.replaceState(null, "", "/");
  expect(takeUnexpectedCalls(), "テストで決めていない通信").toEqual([]);
});
