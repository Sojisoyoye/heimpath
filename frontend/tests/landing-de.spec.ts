/**
 * German landing page (task #323): /de in German, written for German buyers,
 * and the footer's English · Deutsch links.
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

const GERMAN_H1 =
  "Lohnt sich die Immobilie? Finden Sie es vor der Besichtigung heraus."
const ENGLISH_H1 = "Know if a German property is worth buying."

test.use({ storageState: { cookies: [], origins: [] } })

test.describe("German landing page", () => {
  test.skip(!GERMAN_ON, "German version is off in this build")

  test("/de has a German title, headline and copy", async ({ page }) => {
    await page.goto("/de")
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(GERMAN_H1)
    await expect(page).toHaveTitle(/^Immobilie vor dem Kauf prüfen – HeimPath/)
    // The dev server also keeps index.html's default tag; the route's is last.
    await expect(
      page.locator('meta[name="description"]').last(),
    ).toHaveAttribute("content", /Kaufnebenkosten je Bundesland/)
    await expect(
      page.getByRole("link", { name: "Immobilie kostenlos prüfen" }).first(),
    ).toBeVisible()
    // No foreigner framing, and English-only content is hidden or labelled.
    await expect(page.locator("#free-library")).toHaveCount(0)
    await expect(page.getByText("in plain English")).toHaveCount(0)
    await expect(
      page.getByRole("link", { name: "Städteführer (auf Englisch)" }).first(),
    ).toBeVisible()
  })

  test("section links in the footer stay on the German page", async ({
    page,
  }) => {
    await page.goto("/de")
    await expect(
      page.getByRole("contentinfo").getByRole("link", { name: "Funktionen" }),
    ).toHaveAttribute("href", "/de#features")
  })

  test("the footer language links switch between / and /de", async ({
    page,
  }) => {
    await page.goto("/de")
    const languages = page.getByTestId("footer-language")
    const english = languages.getByRole("link", { name: "English" })
    const german = languages.getByRole("link", { name: "Deutsch" })
    await expect(english).toHaveAttribute("href", "/")
    await expect(german).toHaveAttribute("href", "/de")
    await expect(german).toHaveAttribute("lang", "de")
    await expect(german).toHaveAttribute("aria-current", "true")

    await english.click()
    await expect(page).toHaveURL(/\/$/)
    await expect(page.locator("html")).toHaveAttribute("lang", "en")
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(ENGLISH_H1)
    await expect(english).toHaveAttribute("aria-current", "true")

    await german.click()
    await expect(page).toHaveURL(/\/de$/)
    await expect(page.locator("html")).toHaveAttribute("lang", "de")
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(GERMAN_H1)
  })
})
