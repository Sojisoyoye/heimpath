/**
 * Cookieless analytics (Umami) E2E tests — task #313.
 *
 * Analytics is a build-time opt-in: without VITE_UMAMI_WEBSITE_ID and
 * VITE_UMAMI_SCRIPT_URL no script may be injected. The env is read with
 * Vite's loadEnv (mode development) so it mirrors what the dev server sees:
 * frontend/.env* files plus VITE_* process env (the Playwright container
 * shares the dev server's env).
 *
 * The payload allow-list test always runs (CI included): it calls the
 * sanitiser the app registered, through the dev server's module graph.
 */

import path from "node:path"
import { fileURLToPath } from "node:url"
import { expect, type Page, test } from "@playwright/test"
import { loadEnv } from "vite"
import { isSafeAnalyticsScriptUrl } from "../src/lib/analyticsScriptUrl"

const FRONTEND_DIR = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
)
const env = loadEnv("development", FRONTEND_DIR, "VITE_")
const WEBSITE_ID = env.VITE_UMAMI_WEBSITE_ID?.trim() ?? ""
const SCRIPT_URL = env.VITE_UMAMI_SCRIPT_URL?.trim() ?? ""
const DOMAINS = env.VITE_UMAMI_DOMAINS?.trim() || "heimpath.com"
// Mirrors IS_ANALYTICS_CONFIGURED in src/lib/analytics.ts.
const IS_CONFIGURED = !!WEBSITE_ID && isSafeAnalyticsScriptUrl(SCRIPT_URL)

const ANALYTICS_SCRIPT = "script[data-website-id]"
const SECRET = "s3cr3tT0ken"

interface IPayload {
  url: string
  referrer: string
  title: string
}

/** Tracker payloads (as Umami builds them) and the allow-listed result. */
function redactionCases(origin: string) {
  const page = (pathAndQuery: string, referrer = ""): IPayload => ({
    url: `${origin}${pathAndQuery}`,
    referrer,
    title: `Page ${SECRET}`,
  })
  const expected = (route: string, referrer = "") => ({
    url: `${origin}${route}`,
    referrer,
    title: route,
  })
  return [
    [
      page(`/shared/evaluation/${SECRET}`),
      expected("/shared/evaluation/$shareId"),
    ],
    [
      page(`/documents/shared/${SECRET}`),
      expected("/documents/shared/$shareId"),
    ],
    [
      page(`/contract-explainer/shared/${SECRET}`),
      expected("/contract-explainer/shared/$shareId"),
    ],
    [page(`/reset-password?token=${SECRET}`), expected("/reset-password")],
    [page(`/verify-email?token=${SECRET}`), expected("/verify-email")],
    [page(`/JOURNEYS/${SECRET}`), expected("/journeys/$journeyId")],
    [page(`/no-such-page/${SECRET}`), expected("/404")],
    [
      page("/pricing", `https://www.example.com/search?q=${SECRET}`),
      expected("/pricing", "https://www.example.com"),
    ],
    [
      page("/pricing", `/shared/evaluation/${SECRET}?ref=${SECRET}`),
      expected("/pricing", "/shared/evaluation/$shareId"),
    ],
  ] as const
}

async function expectRedacted(results: unknown[], page: Page) {
  const origin = new URL(page.url()).origin
  const cases = redactionCases(origin)
  expect(results).toHaveLength(cases.length)
  cases.forEach(([, expected], i) => {
    expect(results[i]).toMatchObject(expected)
  })
  expect(JSON.stringify(results)).not.toContain(SECRET)
}

// Anonymous (logged-out) access — do not use the authenticated storage state.
test.use({ storageState: { cookies: [], origins: [] } })

test("analytics payloads only carry route templates", async ({ page }) => {
  await page.goto("/pricing")
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible()

  const origin = new URL(page.url()).origin
  const inputs = redactionCases(origin).map(([input]) => input)
  const results = await page.evaluate(async (payloads) => {
    // Same module instance as the app's (Vite dev server), so the router
    // resolver registered by main.tsx is used.
    const modulePath = "/src/lib/analytics.ts"
    const analytics = await import(/* @vite-ignore */ modulePath)
    return payloads.map((p) => analytics.sanitizeAnalyticsPayload(p))
  }, inputs)

  await expectRedacted(results, page)
})

test("only a plain absolute https URL counts as a script URL", () => {
  // Pure function, no browser: run it in one project only.
  test.skip(test.info().project.name !== "chromium", "Pure unit test")
  const accepted = [
    "https://cloud.umami.is/script.js",
    "https://eu.umami.example/script.js?v=2",
  ]
  const rejected = [
    undefined,
    "",
    "http://cloud.umami.is/script.js",
    "//cloud.umami.is/script.js",
    "/script.js",
    "javascript:alert(1)",
    "data:text/javascript,alert(1)",
    "https://cloud.umami.is/script.js extra",
    " https://cloud.umami.is/script.js",
    "https://cloud.umami.is/\nscript.js",
    "https://cloud.umami.is/\tscript.js",
    'https://cloud.umami.is/script.js"><script>alert(1)</script>',
    "https://cloud.umami.is/<script>",
    "https://user:pass@cloud.umami.is/script.js",
    "https://",
  ]
  for (const url of accepted)
    expect(isSafeAnalyticsScriptUrl(url), url).toBe(true)
  for (const url of rejected) {
    expect(isSafeAnalyticsScriptUrl(url), String(url)).toBe(false)
  }
})

test.describe("analytics disabled (env unset)", () => {
  test.skip(IS_CONFIGURED, "VITE_UMAMI_* env vars are set")

  test("injects no analytics script and the app still works", async ({
    page,
  }) => {
    await page.goto("/pricing")
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible()

    await page.goto("/tools")
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible()

    await expect(page.locator(ANALYTICS_SCRIPT)).toHaveCount(0)
    expect(await page.evaluate(() => "umami" in window)).toBe(false)
  })
})

test.describe("analytics enabled (env set)", () => {
  test.skip(!IS_CONFIGURED, "VITE_UMAMI_* env vars are not set")

  test("injects one privacy-configured script that redacts payloads", async ({
    page,
  }) => {
    // Stub the tracker: call the registered before-send hook with sample
    // payloads, as the real tracker does before sending.
    await page.route(
      (url) => url.href === SCRIPT_URL,
      async (route) => {
        const origin = new URL(
          test.info().project.use.baseURL ?? "http://localhost:5173",
        ).origin
        const inputs = redactionCases(origin).map(([input]) => input)
        await route.fulfill({
          contentType: "text/javascript",
          body: `(() => {
            const hook = window[document.currentScript.dataset.beforeSend];
            window.__analyticsResults = ${JSON.stringify(inputs)}
              .map((payload) => hook("event", payload));
          })();`,
        })
      },
    )

    await page.goto("/pricing")

    const script = page.locator(ANALYTICS_SCRIPT)
    await expect(script).toHaveCount(1)
    await expect(script).toHaveAttribute("src", SCRIPT_URL)
    await expect(script).toHaveAttribute("data-website-id", WEBSITE_ID)
    await expect(script).toHaveAttribute("data-domains", DOMAINS)
    await expect(script).toHaveAttribute("data-do-not-track", "true")
    await expect(script).toHaveAttribute("data-exclude-search", "true")
    await expect(script).toHaveAttribute("data-exclude-hash", "true")

    await page.waitForFunction(() => "__analyticsResults" in window)
    const results = await page.evaluate(
      () =>
        (window as unknown as { __analyticsResults: unknown[] })
          .__analyticsResults,
    )
    await expectRedacted(results, page)
  })

  for (const [signal, init] of [
    [
      "Do Not Track",
      () => Object.defineProperty(navigator, "doNotTrack", { value: "1" }),
    ],
    [
      "Global Privacy Control",
      () =>
        Object.defineProperty(navigator, "globalPrivacyControl", {
          value: true,
        }),
    ],
  ] as const) {
    test(`loads no script with ${signal}`, async ({ page }) => {
      await page.addInitScript(init)
      await page.goto("/pricing")
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible()
      await expect(page.locator(ANALYTICS_SCRIPT)).toHaveCount(0)
    })
  }
})
