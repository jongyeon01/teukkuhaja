import { defineConfig } from "vitest/config";

// vite.config.ts의 vinext·cloudflare 플러그인은 단위 테스트에 필요 없고 Workers 런타임을 띄우므로 별도 설정을 쓴다.
export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    include: ["src/**/*.test.ts"],
    environment: "node",
  },
});
