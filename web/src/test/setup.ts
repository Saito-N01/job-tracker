import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach, expect } from "vitest";
import { takeUnexpectedCalls } from "./mockApi";

afterEach(() => {
  cleanup();
  document.cookie = "XSRF-TOKEN=; max-age=0; path=/";
  window.history.replaceState(null, "", "/");
  expect(takeUnexpectedCalls(), "テストで決めていない通信").toEqual([]);
});
