/**
 * Calculators hub E2E Test
 *
 * The MVP shows five calculators. The rest sit behind the build-time flag
 * VITE_FEATURE_ADVANCED_CALCULATORS_ENABLED (CI turns it on so their code
 * stays covered). The Playwright container shares the dev server's .env, so
 * the flag is read from process.env to pick which expectations apply.
 */

import { expect, type Page, test } from "@playwright/test"

const ADVANCED_ENABLED =
  process.env.VITE_FEATURE_ADVANCED_CALCULATORS_ENABLED === "true"

const MVP_CALCULATORS = [
  { tab: "costs", label: "Hidden Costs" },
  { tab: "property-evaluation", label: "Property Evaluation" },
  { tab: "eligibility", label: "Mortgage Eligibility Checker" },
  { tab: "mortgage", label: "Mortgage Amortisation" },
  { tab: "rent-analyser", label: "Rent Analyser" },
] as const

const ADVANCED_CALCULATORS = [
  { tab: "compare", label: "State Comparison" },
  { tab: "cities", label: "City Compare" },
  { tab: "afa", label: "Depreciation (AfA)" },
  { tab: "ownership", label: "GmbH vs. Private" },
  { tab: "speculation-tax", label: "Exit Tax" },
  { tab: "tax-guide", label: "Cross-Border Tax" },
  { tab: "grundsteuer", label: "Property Tax" },
  { tab: "tenant-trap", label: "Tenant Risk" },
  { tab: "geg-retrofit", label: "Energy Retrofit" },
] as const

/** Hub card button for a calculator (its accessible name is the label). */
function calculatorCard(page: Page, label: string) {
  return page.getByRole("button", { name: label, exact: true })
}

async function expectActiveCalculator(page: Page, label: string) {
  await expect(
    page.getByRole("button", { name: "All Calculators" }),
  ).toBeVisible()
  await expect(page.getByText(`/ ${label}`, { exact: true })).toBeVisible()
}

async function expectHub(page: Page) {
  await expect(
    page.getByRole("heading", { name: "Buying & Evaluating" }),
  ).toBeVisible()
  await expect(
    page.getByRole("button", { name: "All Calculators" }),
  ).toHaveCount(0)
}

test.describe("calculators hub (MVP set)", () => {
  test("hub lists the MVP calculators", async ({ page }) => {
    await page.goto("/calculators")

    await expectHub(page)
    await expect(
      page.getByRole("heading", { name: "Financing & Renting" }),
    ).toBeVisible()
    for (const calc of MVP_CALCULATORS) {
      await expect(calculatorCard(page, calc.label)).toBeVisible()
    }
  })

  test("selecting a card opens it and Back returns to the hub", async ({
    page,
  }) => {
    await page.goto("/calculators")

    await calculatorCard(page, "Mortgage Amortisation").click()
    await expect(page).toHaveURL(/tab=mortgage/)
    await expectActiveCalculator(page, "Mortgage Amortisation")

    await page.getByRole("button", { name: "All Calculators" }).click()
    await expectHub(page)
  })

  for (const calc of MVP_CALCULATORS) {
    test(`?tab=${calc.tab} opens ${calc.label}`, async ({ page }) => {
      await page.goto(`/calculators?tab=${calc.tab}`)
      await expectActiveCalculator(page, calc.label)
    })
  }

  test("legacy ?tab=financing opens the eligibility checker", async ({
    page,
  }) => {
    await page.goto("/calculators?tab=financing")
    await expectActiveCalculator(page, "Mortgage Eligibility Checker")
  })

  test("unknown ?tab=search falls back to the hub", async ({ page }) => {
    await page.goto("/calculators?tab=search")
    await expectHub(page)
  })
})

test.describe("advanced calculators (flag off)", () => {
  test.skip(ADVANCED_ENABLED, "advanced calculators are enabled")

  test("hub hides advanced calculators and their sections", async ({
    page,
  }) => {
    await page.goto("/calculators")
    await expectHub(page)

    for (const calc of ADVANCED_CALCULATORS) {
      await expect(calculatorCard(page, calc.label)).toHaveCount(0)
    }
    await expect(
      page.getByRole("heading", { name: "Tax & Ownership" }),
    ).toHaveCount(0)
  })

  for (const calc of ADVANCED_CALCULATORS) {
    test(`?tab=${calc.tab} falls back to the hub`, async ({ page }) => {
      await page.goto(`/calculators?tab=${calc.tab}`)
      await expectHub(page)
      await expect(page.getByText(`/ ${calc.label}`)).toHaveCount(0)
    })
  }
})

test.describe("advanced calculators (flag on)", () => {
  test.skip(!ADVANCED_ENABLED, "advanced calculators are disabled")

  test("hub lists advanced calculators with category filters", async ({
    page,
  }) => {
    await page.goto("/calculators")
    await expectHub(page)

    for (const calc of ADVANCED_CALCULATORS) {
      await expect(calculatorCard(page, calc.label)).toBeVisible()
    }

    await page.getByRole("button", { name: "Tax & Ownership" }).click()
    await expect(calculatorCard(page, "Exit Tax")).toBeVisible()
    await expect(calculatorCard(page, "Hidden Costs")).toHaveCount(0)
  })

  for (const calc of ADVANCED_CALCULATORS) {
    test(`?tab=${calc.tab} opens ${calc.label}`, async ({ page }) => {
      await page.goto(`/calculators?tab=${calc.tab}`)
      await expectActiveCalculator(page, calc.label)
    })
  }
})
