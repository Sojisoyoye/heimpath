/**
 * Cookieless analytics (Umami) E2E test — task #313.
 *
 * Analytics is a build-time opt-in: without VITE_UMAMI_WEBSITE_ID and
 * VITE_UMAMI_SCRIPT_URL no script may be injected. The Playwright container
 * shares the dev server's .env, so the env is read from process.env to pick
 * which expectations apply.
 */

import { expect, test } from "@playwright/test"

const WEBSITE_ID = process.env.VITE_UMAMI_WEBSITE_ID?.trim() ?? ""
const SCRIPT_URL = process.env.VITE_UMAMI_SCRIPT_URL?.trim() ?? ""
const IS_CONFIGURED = !!WEBSITE_ID && !!SCRIPT_URL

const ANALYTICS_SCRIPT = "script[data-website-id]"

// Anonymous (logged-out) access — do not use the authenticated storage state.
test.use({ storageState: { cookies: [], origins: [] } })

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

  test("injects one privacy-configured script tag", async ({ page }) => {
    // Never call the real tracker from tests.
    await page.route(SCRIPT_URL, (route) =>
      route.fulfill({ contentType: "text/javascript", body: "" }),
    )

    await page.goto("/pricing")

    const script = page.locator(ANALYTICS_SCRIPT)
    await expect(script).toHaveCount(1)
    await expect(script).toHaveAttribute("src", SCRIPT_URL)
    await expect(script).toHaveAttribute("data-website-id", WEBSITE_ID)
    await expect(script).toHaveAttribute("data-do-not-track", "true")
    await expect(script).toHaveAttribute("data-exclude-search", "true")
    await expect(script).toHaveAttribute("data-exclude-hash", "true")
    await expect(script).toHaveAttribute(
      "data-domains",
      process.env.VITE_UMAMI_DOMAINS?.trim() || "heimpath.com",
    )
  })
})
