/**
 * The shared toast heading in German (task #323).
 *
 * Runs only when VITE_FEATURE_GERMAN_ENABLED is on. Uses a fresh account, so
 * other tests sharing the superuser never see German.
 */

import path from "node:path"
import { fileURLToPath } from "node:url"
import { expect, test } from "@playwright/test"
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

test.describe("toast heading", () => {
  test.skip(!GERMAN_ON, "German version is off in this build")

  test("a success toast has a German heading", async ({ page }) => {
    const email = randomEmail()
    const password = randomPassword()
    await createUser({ email, password })
    await logInUser(page, email, password)

    await openUserMenu(page)
    await page.getByTestId("language-button").click()
    await page.getByTestId("language-de").click()
    await expect(page.locator("html")).toHaveAttribute("lang", "de")

    await page.goto("/settings")
    await page.getByRole("tab", { name: "Profil" }).click()
    await page.getByRole("button", { name: "Bearbeiten" }).click()
    await page.getByLabel("Vollständiger Name").fill("Erika Muster")
    await page.getByRole("button", { name: "Speichern" }).click()

    await expect(page.getByText("Erledigt!")).toBeVisible()
    await expect(
      page.getByText("Ihre Angaben wurden gespeichert"),
    ).toBeVisible()
  })
})
