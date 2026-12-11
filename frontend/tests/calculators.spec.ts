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
  { tab: "costs", label: "Hidden costs" },
  { tab: "property-evaluation", label: "Property evaluation" },
  { tab: "eligibility", label: "Mortgage eligibility checker" },
  { tab: "mortgage", label: "Mortgage amortisation" },
  { tab: "rent-analyser", label: "Rent analyser" },
] as const

const ADVANCED_CALCULATORS = [
  { tab: "compare", label: "State comparison" },
  { tab: "cities", label: "City compare" },
  { tab: "afa", label: "Depreciation (AfA)" },
  { tab: "ownership", label: "GmbH vs. private" },
  { tab: "speculation-tax", label: "Exit tax" },
  { tab: "tax-guide", label: "Cross-border tax" },
  { tab: "grundsteuer", label: "Property tax" },
  { tab: "tenant-trap", label: "Tenant risk" },
  { tab: "geg-retrofit", label: "Energy retrofit" },
] as const

/** Hub card button for a calculator (its accessible name is the label). */
function calculatorCard(page: Page, label: string) {
  return page.getByRole("button", { name: label, exact: true })
}

/** The "Calculators / <label>" trail above an open calculator. */
function breadcrumb(page: Page) {
  return page.getByRole("navigation", { name: "Breadcrumb" })
}

async function expectActiveCalculator(page: Page, label: string) {
  const trail = breadcrumb(page)
  await expect(trail.getByRole("link", { name: "Calculators" })).toBeVisible()
  await expect(trail.getByText(label, { exact: true })).toHaveAttribute(
    "aria-current",
    "page",
  )
  // One h1 per page: the calculator's own, never the hub's as well.
  await expect(page.locator("h1")).toHaveCount(1)
  await expect(page.getByRole("heading", { name: "Calculators" })).toHaveCount(
    0,
  )
}

async function expectHub(page: Page) {
  await expect(
    page.getByRole("heading", { level: 1, name: "Calculators" }),
  ).toBeVisible()
  await expect(
    page.getByRole("heading", { name: "Buying and evaluating" }),
  ).toBeVisible()
  await expect(breadcrumb(page)).toHaveCount(0)
}

test.describe("calculators hub (MVP set)", () => {
  test("hub lists the MVP calculators", async ({ page }) => {
    await page.goto("/calculators")

    await expectHub(page)
    await expect(
      page.getByRole("heading", { name: "Financing and renting" }),
    ).toBeVisible()
    for (const calc of MVP_CALCULATORS) {
      await expect(calculatorCard(page, calc.label)).toBeVisible()
    }
  })

  test("selecting a card opens it and Back returns to the hub", async ({
    page,
  }) => {
    await page.goto("/calculators")

    await calculatorCard(page, "Mortgage amortisation").click()
    await expect(page).toHaveURL(/tab=mortgage/)
    await expectActiveCalculator(page, "Mortgage amortisation")

    await expect(
      page.getByRole("heading", { level: 1, name: "Mortgage amortisation" }),
    ).toBeVisible()

    await breadcrumb(page).getByRole("link", { name: "Calculators" }).click()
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
    await expectActiveCalculator(page, "Mortgage eligibility checker")
  })

  test("the evaluation's rent link opens the analyser with a way back", async ({
    page,
  }) => {
    await page.goto("/evaluate")
    await page.locator("#purchasePrice").fill("250000")
    await page.getByRole("link", { name: /Estimate market rent/ }).click()

    await expect(page).toHaveURL(/tab=rent-analyser/)
    await expect(
      page.getByRole("heading", { level: 1, name: "Rent analyser" }),
    ).toBeVisible()
    await expect(page.getByTestId("calculator-layout")).toHaveCSS(
      "max-width",
      "640px",
    )
    const back = breadcrumb(page).getByRole("link", { name: "Your property" })
    await back.click()

    // Back on the evaluation, with the draft kept
    await expect(page).toHaveURL(/\/evaluate/)
    await expect(page.locator("#purchasePrice")).toHaveValue("250,000")
  })

  test("example values sit inside the fields, not under them", async ({
    page,
  }) => {
    const examples: [string, string, string][] = [
      ["costs", "#propertyPrice", "e.g. 400,000"],
      ["mortgage", "#propertyPrice", "e.g. 400,000"],
      ["eligibility", "#da-monthlyNetIncome", "e.g. 4,000"],
    ]
    for (const [tab, field, example] of examples) {
      await page.goto(`/calculators?tab=${tab}`)
      await expect(page.locator(field)).toHaveAttribute("placeholder", example)
      await expect(page.getByText(example, { exact: true })).toHaveCount(0)
    }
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
      page.getByRole("heading", { name: "Tax and ownership" }),
    ).toHaveCount(0)
  })

  for (const calc of ADVANCED_CALCULATORS) {
    test(`?tab=${calc.tab} falls back to the hub`, async ({ page }) => {
      await page.goto(`/calculators?tab=${calc.tab}`)
      await expectHub(page)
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

    await page.getByRole("button", { name: "Tax and ownership" }).click()
    await expect(calculatorCard(page, "Exit tax")).toBeVisible()
    await expect(calculatorCard(page, "Hidden costs")).toHaveCount(0)
  })

  for (const calc of ADVANCED_CALCULATORS) {
    test(`?tab=${calc.tab} opens ${calc.label}`, async ({ page }) => {
      await page.goto(`/calculators?tab=${calc.tab}`)
      await expectActiveCalculator(page, calc.label)
    })
  }
})
