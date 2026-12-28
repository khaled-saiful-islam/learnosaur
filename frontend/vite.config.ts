import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import type { Plugin } from "vite";
import { defineConfig } from "vitest/config";

/**
 * Puts the styles inside the built page. The browser paints nothing while a styles file is on its
 * way, so if that hangs, nobody would see the message in index.html either.
 */
const stylesInPage: Plugin = {
  name: "styles-in-page",
  apply: "build",
  transformIndexHtml: {
    order: "post",
    handler: (html, { bundle = {} }) =>
      html.replace(/<link rel="stylesheet"[^>]*href="\/([^"]+)">/g, (link, name: string) => {
        const file = bundle[name];
        return file?.type === "asset" ? `<style>${String(file.source)}</style>` : link;
      }),
  },
};

export default defineConfig({
  plugins: [react(), tailwindcss(), stylesInPage],
  server: {
    // Or every open page reloads when the tests write their report.
    watch: { ignored: ["**/coverage/**"] },
    // The page at /try/ plays the server's own sample games. Nothing else outside this folder.
    fs: { allow: [".", "../backend/app/games/samples"] },
    // The browser only ever talks to one address, so cookies stay first-party.
    // The server must see that address too, because it refuses changes sent from any other site.
    proxy: {
      "/api": { target: process.env.API_URL ?? "http://localhost:1002", changeOrigin: false },
    },
  },
  test: {
    environment: "jsdom",
    setupFiles: "./src/test/setup.ts",
    restoreMocks: true,
    // No test is about how fast the computer is, and the team's other tests may run beside these.
    testTimeout: 30_000,
    unstubGlobals: true,
    coverage: {
      include: ["src/**/*.{ts,tsx}"],
      exclude: ["src/main.tsx", "src/test/**", "src/**/*.test.{ts,tsx}"],
      thresholds: { statements: 80, branches: 80, functions: 80, lines: 80 },
    },
  },
});
