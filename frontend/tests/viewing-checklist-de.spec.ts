/**
 * Viewing checklist in German (task #323): list, create dialog, checklist
 * sections and items, German dates and percentages ("4 %").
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

test.describe("viewing checklist in German", () => {
  test.skip(!GERMAN_ON, "German version is off in this build")

  test("add a viewing and tick off the German checklist", async ({ page }) => {
    const email = randomEmail()
    const password = randomPassword()
    await createUser({ email, password, paid: true })
    await logInUser(page, email, password)
    await openUserMenu(page)
    await page.getByTestId("language-button").click()
    await page.getByTestId("language-de").click()
    await expect(page.locator("html")).toHaveAttribute("lang", "de")

    await page.goto("/viewing-checklist")
    await expect(
      page.getByRole("heading", { name: "Besichtigungs-Checkliste" }),
    ).toBeVisible()
    await expect(page).toHaveTitle("Besichtigungs-Checkliste - HeimPath")
    await expect(page.getByText(/^Noch keine Besichtigungen\./)).toBeVisible()

    await page.getByRole("button", { name: "Besichtigung hinzufügen" }).click()
    const dialog = page.getByRole("dialog")
    await expect(dialog.getByText("Neue Besichtigung")).toBeVisible()
    await dialog
      .getByLabel("Adresse der Immobilie")
      .fill("Karl-Liebknecht-Str. 1, Leipzig")
    await dialog.getByLabel("Besichtigungstermin (optional)").fill("2026-03-14")
    await dialog.getByRole("button", { name: "Anlegen" }).click()

    await expect(page.getByText("Besichtigung angelegt")).toBeVisible()
    await expect(
      page.getByText("Besichtigt am 14. März 2026", { exact: true }),
    ).toBeVisible()
    await expect(page.getByText("Bausubstanz & Zustand")).toBeVisible()
    await expect(page.getByText("Lage & Nachbarschaft")).toBeVisible()
    await expect(page.getByText("Allgemeine Notizen")).toBeVisible()
    await expect(page.getByText(/0\s%\serledigt/)).toBeVisible()

    // 1 of 24 items: 4 % with the German space before the sign.
    await page
      .getByLabel("Keller trocken (keine Feuchtigkeit, kein Schimmel)")
      .click()
    await expect(page.getByText(/4\s%\serledigt/)).toBeVisible()
    await expect(page.getByText("4%")).toHaveCount(0)

    await page.getByRole("button", { name: "Zurück" }).click()
    const row = page.getByTestId("viewing-item")
    await expect(row).toContainText("14. März 2026")
    await expect(row).toContainText(/4\s%\sgeprüft/)
    await row.getByRole("button", { name: "Besichtigung löschen" }).click()
    await expect(page.getByText("Besichtigung gelöscht")).toBeVisible()
    await expect(row).toHaveCount(0)
  })
})
