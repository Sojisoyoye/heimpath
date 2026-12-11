/**
 * Advanced calculators in German (task #323): property tax, exit tax, AfA,
 * tenant risk and energy retrofit follow the account's language, with German
 * numbers ("137,70 €", "20 %").
 *
 * Runs only when VITE_FEATURE_GERMAN_ENABLED and
 * VITE_FEATURE_ADVANCED_CALCULATORS_ENABLED are on. Uses a fresh account, so
 * other tests sharing the superuser never see German.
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
const ADVANCED_ON = env.VITE_FEATURE_ADVANCED_CALCULATORS_ENABLED === "true"

async function logInInGerman(page: Page) {
  const email = randomEmail()
  const password = randomPassword()
  await createUser({ email, password })
  await logInUser(page, email, password)
  await openUserMenu(page)
  await page.getByTestId("language-button").click()
  await page.getByTestId("language-de").click()
  await expect(page.locator("html")).toHaveAttribute("lang", "de")
}

test.describe("advanced calculators in German", () => {
  test.skip(!GERMAN_ON, "German version is off in this build")
  test.skip(!ADVANCED_ON, "advanced calculators are off in this build")
  test.use({ storageState: { cookies: [], origins: [] } })

  test("property tax and exit tax are in German", async ({ page }) => {
    await logInInGerman(page)

    await page.goto("/calculators?tab=grundsteuer")
    await expect(page.getByText("Grundsteuerrechner")).toBeVisible()
    await expect(page.locator("#state")).toContainText("Berlin")
    await expect(
      page.getByText("Bundesmodell — Steuermesszahl 0,31 ‰"),
    ).toBeVisible()
    await expect(
      page.getByRole("button", { name: /^Berlin 810\s%$/ }),
    ).toBeVisible()
    await expect(
      page.getByText("Geben Sie den Grundsteuerwert ein, um Ihre Schätzung"),
    ).toBeVisible()
    await page.locator("#grundsteuerwert").fill("50000")
    await expect(
      page.getByText("Grundsteuer pro Jahr", { exact: true }).first(),
    ).toBeVisible()
    await expect(page.getByText(/^137,70\s€$/).first()).toBeVisible()
    await expect(page.getByText("Hebesätze im Vergleich")).toBeVisible()

    await page.goto("/calculators?tab=speculation-tax")
    await expect(page.getByText("Spekulationssteuer-Rechner")).toBeVisible()
    const purchaseYear = new Date().getFullYear() - 4
    await page.locator("#purchasePrice").fill("400000")
    await page.locator("#purchaseYear").fill(String(purchaseYear))
    await page.locator("#salePrice").fill("500000")
    await expect(page.locator("#purchasePrice")).toHaveValue("400.000")
    await expect(page.getByText("Steuerpflichtiger Verkauf")).toBeVisible()
    await expect(
      page.getByText(`Warten Sie bis ${purchaseYear + 10}`, { exact: false }),
    ).toBeVisible()
    await expect(page.getByText("Haltedauer (geschätzt)")).toBeVisible()
    await expect(page.getByText("4 Jahre", { exact: true })).toBeVisible()
    await expect(page.getByText("Nettoerlös über 12 Jahre")).toBeVisible()
  })

  test("AfA, tenant risk and energy retrofit are in German", async ({
    page,
  }) => {
    await logInInGerman(page)

    await page.goto("/calculators?tab=afa")
    await expect(page.getByText("AfA-Rechner")).toBeVisible()
    await expect(page.getByText(/^→ 2\s% AfA$/)).toBeVisible()
    await page.locator("#propertyValue").fill("400000")
    await page.locator("#annualRent").fill("15000")
    await expect(page.getByText(/^5\.600\s€$/).first()).toBeVisible()
    await expect(page.getByText("Steuerersparnis über 10 Jahre")).toBeVisible()

    await page.goto("/calculators?tab=tenant-trap")
    await expect(page.getByText("Stresstest Mietausfall")).toBeVisible()
    await page.locator("#numUnits").fill("5")
    await page.locator("#avgMonthlyRent").fill("900")
    await page.locator("#avgMonthlyMortgage").fill("600")
    await page.locator("#monthlyFixedCosts").fill("200")
    await page.locator("#cashReserves").fill("50000")
    await expect(page.getByText("Rücklagen reichen aus")).toBeVisible()
    await expect(
      page.getByText(/— 1 Einheit zahlt nicht bei 20\s%/),
    ).toBeVisible()
    await expect(page.getByText("9 J. 5 M.")).toBeVisible()
    await expect(page.getByText("Ablauf einer Räumungsklage")).toBeVisible()

    await page.goto("/calculators?tab=geg-retrofit")
    await expect(page.getByText("Sanierungskosten-Rechner")).toBeVisible()
    await page.locator("#sizeSqm").fill("85")
    await expect(
      page.getByText("Dämmung oberste Geschossdecke / Dach", { exact: true }),
    ).toBeVisible()
    await expect(
      page.getByText(/^Pflicht, falls ungedämmt · Keine Förderung · GModG/),
    ).toBeVisible()
    await expect(page.getByText("Kein Zwang zum Heizungstausch")).toBeVisible()
  })
})

test.describe("advanced calculators in English", () => {
  test.skip(!ADVANCED_ON, "advanced calculators are off in this build")

  test("tenant risk keeps its English copy and formats", async ({ page }) => {
    await page.goto("/calculators?tab=tenant-trap")
    await page.locator("#numUnits").fill("5")
    await page.locator("#avgMonthlyRent").fill("900")
    await page.locator("#avgMonthlyMortgage").fill("600")
    await page.locator("#monthlyFixedCosts").fill("200")
    await page.locator("#cashReserves").fill("50000")
    await expect(page.getByText("Reserves sufficient")).toBeVisible()
    await expect(page.getByText("— 1 unit non-paying at 20%")).toBeVisible()
    await expect(page.getByText("9y 5m")).toBeVisible()
    await expect(page.getByText("€12,200", { exact: true })).toBeVisible()
  })

  test("property tax keeps its English copy and formats", async ({ page }) => {
    await page.goto("/calculators?tab=grundsteuer")
    await expect(
      page.getByText("Bundesmodell — 0.31‰ Steuermesszahl"),
    ).toBeVisible()
    await page.locator("#grundsteuerwert").fill("50000")
    await expect(page.getByText("€137.70").first()).toBeVisible()
    await expect(page.getByText("€17.0000")).toBeVisible()
    await expect(
      page.getByRole("button", { name: "Berlin 810%" }),
    ).toBeVisible()
  })
})
