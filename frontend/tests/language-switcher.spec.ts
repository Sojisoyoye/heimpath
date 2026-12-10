/**
 * Language switcher for the German version (task #323).
 *
 * Runs only when VITE_FEATURE_GERMAN_ENABLED is on (the full CI suite turns
 * it on). Uses a fresh account, so other tests sharing the superuser never
 * see German formats.
 */

import path from "node:path"
import { fileURLToPath } from "node:url"
import { expect, type Page, test } from "@playwright/test"
import { loadEnv } from "vite"

import { createUser } from "./utils/privateApi"
import { randomEmail, randomPassword } from "./utils/random"
import { logInUser, openUserMenu } from "./utils/user"

const FRONTEND_DIR = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
)
const env = loadEnv("development", FRONTEND_DIR, "VITE_")
const GERMAN_ON = env.VITE_FEATURE_GERMAN_ENABLED === "true"

test.use({ storageState: { cookies: [], origins: [] } })

async function savedLanguage(page: Page): Promise<string> {
  const res = await page.request.get("/api/v1/users/me")
  expect(res.ok()).toBe(true)
  return (await res.json()).preferred_language
}

test.describe("language switcher", () => {
  test.skip(!GERMAN_ON, "German version is off in this build")

  test("the account menu switches to German and the account remembers it", async ({
    page,
  }) => {
    const email = randomEmail()
    const password = randomPassword()
    await createUser({ email, password })
    await logInUser(page, email, password)
    await expect(page.locator("html")).toHaveAttribute("lang", "en")

    await openUserMenu(page)
    await page.getByTestId("language-button").click()
    await page.getByTestId("language-de").click()

    await expect(page.locator("html")).toHaveAttribute("lang", "de")
    await expect.poll(() => savedLanguage(page)).toBe("de")

    // A new device (no local choice) picks the account's language up.
    await page.evaluate(() => localStorage.removeItem("heimpath.locale"))
    await page.reload()
    await expect(page.locator("html")).toHaveAttribute("lang", "de")
  })

  test("settings switch the language back to English", async ({ page }) => {
    const email = randomEmail()
    const password = randomPassword()
    await createUser({ email, password })
    await logInUser(page, email, password)

    await page.goto("/settings")
    await page.getByTestId("language-select").click()
    await page.getByRole("option", { name: "Deutsch" }).click()
    await expect(page.locator("html")).toHaveAttribute("lang", "de")
    await expect(page.getByText("Sprache", { exact: true })).toBeVisible()

    await page.getByTestId("language-select").click()
    await page.getByRole("option", { name: "English" }).click()
    await expect(page.locator("html")).toHaveAttribute("lang", "en")
    await expect.poll(() => savedLanguage(page)).toBe("en")
  })

  test("the app shell is in German after switching", async ({ page }) => {
    const email = randomEmail()
    const password = randomPassword()
    await createUser({ email, password })
    await logInUser(page, email, password)

    await openUserMenu(page)
    await page.getByTestId("language-button").click()
    await page.getByTestId("language-de").click()
    await expect(page.locator("html")).toHaveAttribute("lang", "de")

    const topBar = page.getByTestId("app-top-bar")
    await expect(
      topBar.getByRole("link", { name: "Bewertungen", exact: true }),
    ).toBeVisible()
    await expect(
      topBar.getByRole("link", { name: "Kaufplan", exact: true }),
    ).toBeVisible()
    await openUserMenu(page)
    await expect(page.getByRole("menuitem", { name: "Abmelden" })).toBeVisible()
  })
})
