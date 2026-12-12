/**
 * German PDF reports, chart axes and data dates (task #323).
 *
 * The hidden costs PDF is checked in both languages: the fonts are blocked so
 * the report falls back to Helvetica, whose text jsPDF writes as plain
 * strings in the file. The ownership chart's axis and the city comparison's
 * data date are checked in German (mocked API answers).
 *
 * Uses fresh accounts, so other tests sharing the superuser never see German.
 */

import { readFile } from "node:fs/promises"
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

test.use({ storageState: { cookies: [], origins: [] } })

/** Log in a fresh account, switched to German when asked. */
async function logInFreshUser(page: Page, german: boolean) {
  const email = randomEmail()
  const password = randomPassword()
  await createUser({ email, password })
  await logInUser(page, email, password)
  if (!german) return
  await openUserMenu(page)
  await page.getByTestId("language-button").click()
  await page.getByTestId("language-de").click()
  await expect(page.locator("html")).toHaveAttribute("lang", "de")
}

/** Export the hidden costs report and return the PDF's text (latin1). */
async function hiddenCostsPdf(
  page: Page,
  labels: { submit: string; export: string },
): Promise<string> {
  // Without the app font the report uses Helvetica, with readable strings.
  await page.route("**/fonts/instrument-sans/**", (route) => route.abort())
  await page.goto("/calculators?tab=costs")
  await page.locator("#propertyPrice").fill("400000")
  await page.getByRole("button", { name: labels.submit }).click()
  await expect(page.getByTestId("hidden-costs-result")).toBeVisible()

  const downloadPromise = page.waitForEvent("download")
  await page.getByRole("button", { name: labels.export }).click()
  const file = await (await downloadPromise).path()
  // jsPDF escapes parentheses in its strings: "\(RDG\)".
  return (await readFile(file)).toString("latin1").replace(/\\([()])/g, "$1")
}

/** One scenario of an ownership comparison answer, cash flow over two years. */
function ownershipScenario(cumulative: [number, number]) {
  return {
    effective_tax_rate: 0.3,
    year1_tax: 5000,
    year1_net_income: 45000,
    total_net_rental_income: cumulative[1],
    exit_property_value: 1000000,
    capital_gains: 0,
    capital_gains_tax: 0,
    distribution_tax: 0,
    net_exit_proceeds: 1000000,
    total_wealth: 1000000 + cumulative[1],
    projections: cumulative.map((value, i) => ({
      year: i + 1,
      rental_income: 50000,
      tax: 5000,
      net_income_after_tax: 45000,
      cumulative_net_income: value,
      property_value: 1000000,
    })),
  }
}

function comparisonArea(key: string, name: string) {
  return {
    key,
    name,
    area_type: "city",
    state_code: key.slice(0, 2),
    state_name: name,
    avg_price_per_sqm: 5000,
    price_range_min: 4000,
    price_range_max: 6000,
    avg_rent_per_sqm: 15,
    rent_range_min: 12,
    rent_range_max: 18,
    gross_rental_yield: 3.6,
    transfer_tax_rate: 6,
    agent_fee_percent: 3.57,
    trend: "rising",
    has_mietspiegel: true,
  }
}

const AREAS = [
  {
    key: "BE/Berlin",
    name: "Berlin",
    area_type: "city",
    state_code: "BE",
    state_name: "Berlin",
  },
  {
    key: "HH/Hamburg",
    name: "Hamburg",
    area_type: "city",
    state_code: "HH",
    state_name: "Hamburg",
  },
]

test.describe("PDF reports", () => {
  test("the English hidden costs report is unchanged", async ({ page }) => {
    await logInFreshUser(page, false)
    const pdf = await hiddenCostsPdf(page, {
      submit: "Show my total cost",
      export: "Export results",
    })

    expect(pdf).toContain("Hidden Costs Calculator Report")
    expect(pdf).toContain("Generated: ")
    expect(pdf).toContain("1. Property Details")
    expect(pdf).toContain("Property Transfer Tax (Grunderwerbsteuer)")
    expect(pdf).toContain("Page 1 of 1")
    expect(pdf).toContain(
      "General information only, not a legal service (RDG) or tax assistance (StBerG).",
    )
  })

  test("the German hidden costs report is in German", async ({ page }) => {
    test.skip(!GERMAN_ON, "German version is off in this build")
    await logInFreshUser(page, true)
    const pdf = await hiddenCostsPdf(page, {
      submit: "Gesamtkosten anzeigen",
      export: "Ergebnisse exportieren",
    })

    expect(pdf).toContain("Kaufnebenkosten-Bericht")
    expect(pdf).toContain("Erstellt: ")
    expect(pdf).toContain("1. Angaben zur Immobilie")
    expect(pdf).toContain("Seite 1 von 1")
    // Money and the disclaimer in German; no English left.
    expect(pdf).toContain("400.000")
    expect(pdf).toContain(
      "Nur allgemeine Informationen, keine Rechtsdienstleistung (RDG)",
    )
    expect(pdf).not.toContain("General information only")
    expect(pdf).not.toContain("Page 1 of")
  })
})

test.describe("German chart axes and data dates", () => {
  test.skip(!GERMAN_ON, "German version is off in this build")
  test.skip(!ADVANCED_ON, "advanced calculators are disabled")

  test("the ownership chart axis reads Tsd. and Mio.", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await logInFreshUser(page, true)
    await page.route("**/calculators/ownership-comparison/calculate", (route) =>
      route.fulfill({
        json: {
          private: ownershipScenario([150000, 1500000]),
          gmbh: ownershipScenario([120000, 1200000]),
          breakeven_year: null,
          gmbh_advantage_at_exit: -300000,
          recommendation: "Private",
          exit_structure: "asset_deal",
          extended_trade_tax_reduction: true,
        },
      }),
    )
    await page.goto("/calculators?tab=ownership")
    await page.locator("#totalPropertyValue").fill("1000000")
    await page.locator("#annualRentalIncome").fill("50000")
    await page
      .getByRole("button", { name: "Eigentumsformen vergleichen" })
      .click()

    const ticks = page.locator(
      ".recharts-yAxis-tick-labels .recharts-cartesian-axis-tick-value",
    )
    await expect(ticks.first()).toBeVisible()
    const labels = (await ticks.allTextContents()).map((t) => t.trim())
    // e.g. "0", "400 Tsd.", "800 Tsd.", "1,2 Mio.", "1,6 Mio."
    expect(
      labels.some((l) => /^\d+\sTsd\.$/.test(l)),
      labels.join(),
    ).toBe(true)
    expect(
      labels.some((l) => /^\d+,\d\sMio\.$/.test(l)),
      labels.join(),
    ).toBe(true)
    expect(labels.filter((l) => /[kM]$/.test(l))).toEqual([])

    await page
      .locator(".recharts-responsive-container")
      .first()
      .scrollIntoViewIfNeeded()
    // No tooltip over the axis; let the area animation finish.
    await page.mouse.move(0, 0)
    await page.waitForTimeout(2000)
    await page.screenshot({
      path: "test-results/ownership-chart-de-390.png",
      fullPage: false,
    })
  })

  test("the city comparison shows the data date in German", async ({
    page,
  }) => {
    await logInFreshUser(page, true)
    await page.route("**/api/v1/market/areas", (route) =>
      route.fulfill({ json: { areas: AREAS } }),
    )
    await page.route("**/api/v1/market/compare?*", (route) =>
      route.fulfill({
        json: {
          areas: [
            comparisonArea("BE/Berlin", "Berlin"),
            comparisonArea("HH/Hamburg", "Hamburg"),
          ],
          data_freshness: {
            last_updated: "2026-01-15",
            age_days: 400,
            is_stale: true,
            max_age_days: 365,
          },
        },
      }),
    )
    await page.goto("/calculators?tab=cities")
    await page.getByRole("button", { name: /Städte zum Vergleich/ }).click()
    await page.getByRole("button", { name: /^Berlin/ }).click()
    await page.getByRole("button", { name: /^Hamburg/ }).click()

    await expect(
      page.getByText(/zuletzt am 15\. Januar 2026 aktualisiert/),
    ).toBeVisible()
  })
})
