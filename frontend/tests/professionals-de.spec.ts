/**
 * Professionals directory in German (task #323).
 *
 * Runs only when both the professionals directory and the German version are
 * on. Uses a fresh account, so other tests sharing the superuser never see
 * German.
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
const PROFESSIONALS_ON = env.VITE_FEATURE_PROFESSIONALS_ENABLED === "true"

test.use({ storageState: { cookies: [], origins: [] } })

async function logInFreshUser(page: Page) {
  const email = randomEmail()
  const password = randomPassword()
  await createUser({ email, password })
  await logInUser(page, email, password)
}

async function switchToGerman(page: Page) {
  await openUserMenu(page)
  await page.getByTestId("language-button").click()
  await page.getByTestId("language-de").click()
  await expect(page.locator("html")).toHaveAttribute("lang", "de")
}

test.describe("professionals directory", () => {
  test.skip(
    !GERMAN_ON || !PROFESSIONALS_ON,
    "German version or professionals directory off",
  )

  test("the directory and a profile are in German", async ({ page }) => {
    await logInFreshUser(page)
    await switchToGerman(page)

    await page.goto("/professionals?type=lawyer")
    const main = page.getByRole("main")
    await expect(
      main.getByRole("heading", { name: "Expertenverzeichnis" }),
    ).toBeVisible()
    await expect(main.getByText("Filter", { exact: true })).toBeVisible()
    await expect(main.getByRole("combobox").first()).toHaveText("Rechtsanwalt")
    await expect(main.getByText(/^\d+ von \d+ Experten$/)).toBeVisible()
    await expect(main.getByText("Profil ansehen →").first()).toBeVisible()
    await expect(main).not.toContainText("Professional Directory")

    await main.getByText("Profil ansehen →").first().click()
    await page.waitForURL(/\/professionals\/[0-9a-f-]{36}/)
    await expect(
      main.getByRole("button", { name: "Zurück zum Verzeichnis" }),
    ).toBeVisible()
    await expect(main.getByText("Kontakt", { exact: true })).toBeVisible()
    await expect(
      main.getByRole("heading", { name: "Bewertung schreiben" }),
    ).toBeVisible()
    await expect(main.getByText(/^Bewertungen \(\d+\)$/)).toBeVisible()

    await main.getByRole("button", { name: "Experten kontaktieren" }).click()
    const dialog = page.getByRole("dialog")
    await expect(dialog.getByText(/ kontaktieren$/)).toBeVisible()
    await expect(
      dialog.getByRole("button", { name: "Anfrage senden" }),
    ).toBeVisible()
    await expect(dialog.getByPlaceholder("Max Mustermann")).toBeVisible()
  })
})

test.describe("professionals directory in English", () => {
  test.skip(!PROFESSIONALS_ON, "professionals directory off")

  test("keeps its English copy", async ({ page }) => {
    await logInFreshUser(page)

    await page.goto("/professionals?type=tax_advisor")
    const main = page.getByRole("main")
    await expect(
      main.getByRole("heading", { name: "Professional Directory" }),
    ).toBeVisible()
    await expect(main.getByRole("combobox").first()).toHaveText("Tax Advisor")
    await expect(
      main.getByText(/^Showing \d+ of \d+ professionals$/),
    ).toBeVisible()
    await expect(main.getByText("View profile →").first()).toBeVisible()
  })
})
