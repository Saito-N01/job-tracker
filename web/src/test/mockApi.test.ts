import { expect, it } from "vitest";
import { api } from "@/lib/api";
import { mockApi, takeUnexpectedCalls } from "./mockApi";

it("決めていない通信を記録する(残っていれば setup.ts がテストを失敗にする)", async () => {
  mockApi({ "GET /api/user": { body: {} } });
  await api("/user");
  expect(takeUnexpectedCalls()).toEqual([]);

  await api("/stats").catch(() => {});

  expect(takeUnexpectedCalls()).toEqual(["GET /api/stats"]);
  expect(takeUnexpectedCalls()).toEqual([]);
});
