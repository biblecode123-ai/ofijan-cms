import { defineConfig } from "vitest/config";
import path from "path";

export default defineConfig({
  test: {
    globals: true,
    environment: "node",
    include: ["src/**/*.test.ts", "src/**/*.test.tsx"],
    // Cap concurrent workers at 1: parallel fork spawning intermittently times
    // out on Windows dev machines under load ("Timeout waiting for worker to
    // respond"), failing the jsdom-environment test files with pool errors
    // instead of real assertions. A single worker still gets a fresh isolated
    // module registry per file, and the suite is tiny (~6 files) so running
    // files one at a time costs nothing.
    maxWorkers: 1,
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "src"),
    },
  },
});
