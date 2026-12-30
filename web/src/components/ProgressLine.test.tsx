import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import type { ClosedReason, ReachedStatus } from "@/lib/types";
import { ProgressLine } from "./ProgressLine";

function steps(reached: ReachedStatus, reason: ClosedReason | null) {
  const { unmount } = render(<ProgressLine reachedStatus={reached} closedReason={reason} />);
  const result = screen.getAllByRole("listitem").map((item) => ({
    text: item.textContent,
    current: item.getAttribute("aria-current") === "step",
    look: item.dataset.look,
  }));
  unmount();
  return result;
}

it("選考中は、今の段階まで色を付ける", () => {
  expect(steps("interviewing", null)).toEqual([
    { text: "検討", current: false, look: "done" },
    { text: "書類", current: false, look: "done" },
    { text: "面接", current: true, look: "done" },
    { text: "内定", current: false, look: "todo" },
  ]);
});

it.each([
  ["considering", "withdrawn", ["辞退", "書類", "面接", "内定"], 1],
  ["screening", "rejected", ["検討", "不合格", "面接", "内定"], 2],
  ["interviewing", "withdrawn", ["検討", "書類", "辞退", "内定"], 3],
  ["offered", "declined", ["検討", "書類", "面接", "内定辞退"], 4],
] as const)("終了(%s で %s)は、到達した段階まで灰色で、その名前が理由になる", (reached, reason, texts, gray) => {
  const result = steps(reached, reason);

  expect(result.map((step) => step.text)).toEqual(texts);
  expect(result.filter((step) => step.look === "ended")).toHaveLength(gray);
  expect(result.some((step) => step.look === "done")).toBe(false);
});
