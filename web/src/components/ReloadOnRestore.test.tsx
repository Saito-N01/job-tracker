import { render } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { ReloadOnRestore } from "./ReloadOnRestore";

it("「戻る」で復元された画面だけを読み込み直す", () => {
  const reload = vi.fn();
  vi.stubGlobal("location", { reload });
  render(<ReloadOnRestore />);

  window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: false }));
  expect(reload).not.toHaveBeenCalled();

  window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true }));
  expect(reload).toHaveBeenCalledOnce();
});
