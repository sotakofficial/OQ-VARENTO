import { defineConfig } from "vitest/config";
export default defineConfig({
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts", "tests/**/*.bench.ts", "packages/**/*.test.ts"],
    clearMocks: true,
    testTimeout: 30000
  }
});
