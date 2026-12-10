/**
 * German URLs (task #323): /de addresses, links that keep the prefix, the
 * address bar following a language switch, and hreflang links.
 *
 * Runs only when VITE_FEATURE_GERMAN_ENABLED is on (the full CI suite turns
 * it on). Logged out, so no account language interferes.
 */

import path from "node:path"
import { fileURLToPath } from "node:url"
import { expect, test } from "@playwright/test"
import { loadEnv } from "vite"

const FRONTEND_DIR = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
)
const env = loadEnv("development", FRONTEND_DIR, "VITE_")
const GERMAN_ON = env.VITE_FEATURE_GERMAN_ENABLED === "true"

test.use({ storageState: { cookies: [], origins: [] } })

test.describe("German URLs", () => {
  test.skip(!GERMAN_ON, "German version is off in this build")

  test("/de opens the landing page in German with hreflang links", async ({
    page,
  }) => {
    await page.goto("/de")
    await expect(page.locator("html")).toHaveAttribute("lang", "de")
    await expect(page).toHaveURL(/\/de$/)
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      "href",
      "https://heimpath.com/de",
    )
    await expect(page.locator('link[hreflang="en"]')).toHaveAttribute(
      "href",
      "https://heimpath.com/",
    )
    await expect(page.locator('link[hreflang="x-default"]')).toHaveAttribute(
      "href",
      "https://heimpath.com/",
    )
  })

  test("any page works under /de, links drop the prefix where no German page exists", async ({
    page,
  }) => {
    await page.goto("/de/login")
    await expect(page.locator("html")).toHaveAttribute("lang", "de")
    await expect(page.getByTestId("email-input")).toBeVisible()
    // The login page has no indexed German version, so its links are plain.
    await expect(page.locator('a[href="/signup"]').first()).toBeVisible()
  })

  test("a German device opening / lands on /de", async ({ page }) => {
    await page.goto("/")
    await expect(page.locator("html")).toHaveAttribute("lang", "en")
    await page.evaluate(() => {
      localStorage.setItem("heimpath.locale", "de")
    })
    await page.goto("/")
    await expect(page).toHaveURL(/\/de$/)
    await expect(page.locator("html")).toHaveAttribute("lang", "de")
  })
})
