import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import NotFound from "./not-found";

it("日本語で伝え、ホームに戻れる", () => {
  render(<NotFound />);

  expect(screen.getByRole("heading")).toHaveTextContent("ページが見つかりません");
  expect(screen.getByRole("link", { name: "ホームに戻る" })).toHaveAttribute("href", "/");
});
