import { svelte } from "@sveltejs/vite-plugin-svelte";
import { svelteTesting } from "@testing-library/svelte/vite";
import { defineConfig } from "vitest/config";

// `base: "./"` keeps every asset URL relative, so one build works under a
// repository subpath (/mapoli-website/) and at the root of a custom domain.
export default defineConfig({
  base: "./",
  plugins: [svelte(), svelteTesting()],
  build: {
    target: "es2022",
    sourcemap: true,
  },
  test: {
    environment: "jsdom",
    include: ["src/**/*.test.ts"],
    setupFiles: ["./src/test-setup.ts"],
  },
});
