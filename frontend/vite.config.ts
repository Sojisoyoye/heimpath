import { readFileSync } from "node:fs"
import path from "node:path"
import tailwindcss from "@tailwindcss/vite"
import { tanstackRouter } from "@tanstack/router-plugin/vite"
import react from "@vitejs/plugin-react-swc"
import { defineConfig, type Plugin } from "vite"

/**
 * Fills %PASS_PRICE_EUR% and %PASS_DURATION_MONTHS% in index.html (JSON-LD
 * offer) from marketing.json, so the pass price lives in one place.
 */
function passPriceHtml(): Plugin {
  const marketing = JSON.parse(
    readFileSync(
      path.resolve(__dirname, "src/common/constants/marketing.json"),
      "utf-8",
    ),
  )
  return {
    name: "heimpath-pass-price",
    transformIndexHtml: {
      order: "pre",
      handler: (html) =>
        html
          .replaceAll("%PASS_PRICE_EUR%", String(marketing.pass.priceEur))
          .replaceAll(
            "%PASS_DURATION_MONTHS%",
            String(marketing.pass.durationMonths),
          ),
    },
  }
}

// https://vitejs.dev/config/
export default defineConfig({
  build: {
    // Disable Vite's inline modulepreload polyfill so it doesn't violate
    // the `script-src 'self'` CSP directive (the polyfill is only needed
    // for browsers that are >3 years old and no longer in our support matrix).
    modulePreload: { polyfill: false },
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  server: {
    watch: {
      usePolling: true,
    },
    // Proxy /api/... to the backend so cookies are set on the same origin
    // (localhost) in both local dev and playwright CI.  Without this, the
    // backend at a different hostname (e.g. backend:8000) would set cookies
    // on its own domain, making them invisible to document.cookie at
    // localhost:5173 and breaking isLoggedIn() checks.
    //
    // BACKEND_URL (non-VITE prefix) is used here so the proxy target is a
    // server-side-only value and is not baked into the client bundle.
    // VITE_API_URL is intentionally not used here: when set (e.g. in the
    // playwright container), it would also appear in import.meta.env and make
    // OpenAPI.BASE point directly at the backend hostname, bypassing this proxy.
    proxy: {
      "/api": {
        target: process.env.BACKEND_URL ?? "http://localhost:8000",
        changeOrigin: true,
      },
    },
  },
  plugins: [
    tanstackRouter({
      target: "react",
      autoCodeSplitting: true,
    }),
    react(),
    tailwindcss(),
    passPriceHtml(),
  ],
})
