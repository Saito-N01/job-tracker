import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  resolve: { tsconfigPaths: true },
  test: {
    environment: "jsdom",
    include: ["src/**/*.test.{ts,tsx}"],
    setupFiles: ["src/test/setup.ts"],
    // テストの結果が、動かす場所の時刻の設定で変わらないようにする。
    env: { TZ: "UTC" },
    unstubGlobals: true,
    restoreMocks: true,
  },
});
