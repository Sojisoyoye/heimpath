/**
 * Ownership comparison (GmbH vs. private) E2E Test
 *
 * The calculate endpoint is mocked so each test controls who wins. Checks
 * the break-even note (only when the GmbH wins on total wealth, labelled as
 * rental cash flow before exit tax), the exit breakdown that adds up to the
 * net exit proceeds, the GmbH tax inputs sent to the API, and the copy of
 * the empty state. The calculator sits behind the advanced-calculators flag.
 */

import { expect, type Page, test } from "@playwright/test"

const ADVANCED_ENABLED =
  process.env.VITE_FEATURE_ADVANCED_CALCULATORS_ENABLED === "true"

const CALCULATE_URL = "**/calculators/ownership-comparison/calculate"

/** One scenario of a calculate response (projections kept to two years). */
function scenario(overrides: Record<string, number>) {
  return {
    effective_tax_rate: 0.15825,
    year1_tax: 5064,
    year1_net_income: 37436,
    total_net_rental_income: 707064.18,
    exit_property_value: 1557967.42,
    capital_gains: 557967.42,
    capital_gains_tax: 0,
    distribution_tax: 0,
    net_exit_proceeds: 1557967.42,
    total_wealth: 2265031.6,
    projections: [1, 2].map((year) => ({
      year,
      rental_income: 50000,
      tax: 5000,
      net_income_after_tax: 45000,
      cumulative_net_income: 45000 * year,
      property_value: 1000000,
    })),
    ...overrides,
  }
}

/** Audit scenario (EUR 1M, 15 years): private wins, GmbH cash flow leads. */
const PRIVATE_WINS = {
  private: scenario({
    effective_tax_rate: 0.4431,
    total_net_rental_income: 574586.19,
    total_wealth: 2132553.61,
  }),
  gmbh: scenario({
    capital_gains_tax: 88298.34,
    distribution_tax: 123875.22,
    net_exit_proceeds: 1345793.86,
    total_wealth: 2052858.04,
  }),
  breakeven_year: 2,
  gmbh_advantage_at_exit: -79695.57,
  recommendation: "Private ownership is more tax-efficient for your scenario",
  exit_structure: "asset_deal",
  extended_trade_tax_reduction: true,
}

const GMBH_WINS = {
  ...PRIVATE_WINS,
  private: scenario({
    effective_tax_rate: 0.4431,
    total_net_rental_income: 574586.19,
    capital_gains_tax: 247237.36,
    net_exit_proceeds: 1310730.06,
    total_wealth: 1885316.25,
  }),
  gmbh_advantage_at_exit: 167541.79,
  recommendation: "GmbH structure is more tax-efficient for your scenario",
}

/** Open the calculator and answer calculate requests with `response`. */
async function openWithResponse(page: Page, response: object) {
  const bodies: Record<string, unknown>[] = []
  await page.route(CALCULATE_URL, async (route) => {
    bodies.push(route.request().postDataJSON())
    await route.fulfill({ json: response })
  })
  await page.goto("/calculators?tab=ownership")
  return bodies
}

/** Fill the required fields and run the comparison. */
async function compare(page: Page) {
  await page.locator("#totalPropertyValue").fill("1000000")
  await page.locator("#annualRentalIncome").fill("50000")
  await page
    .getByRole("button", { name: "Compare ownership structures" })
    .click()
}

test.describe("ownership comparison", () => {
  test.skip(!ADVANCED_ENABLED, "advanced calculators are disabled")

  test("the empty state names the real button", async ({ page }) => {
    await page.goto("/calculators?tab=ownership")

    await expect(
      page.getByText(
        "Enter property details and select Compare ownership structures",
      ),
    ).toBeVisible()
  })

  test("currency inputs show their unit", async ({ page }) => {
    await page.goto("/calculators?tab=ownership")

    await expect(page.getByLabel("Total property value (€)")).toBeVisible()
    await expect(page.getByLabel("Annual rental income (€)")).toBeVisible()
  })

  test("when private wins, no break-even note is shown", async ({ page }) => {
    await openWithResponse(page, PRIVATE_WINS)
    await compare(page)

    await expect(page.getByText("Private advantage")).toBeVisible()
    await expect(page.getByText(/breaks even/)).toHaveCount(0)
  })

  test("when the GmbH wins, the note is about rental cash flow", async ({
    page,
  }) => {
    await openWithResponse(page, GMBH_WINS)
    await compare(page)

    await expect(
      page.getByText(
        "GmbH rental cash flow breaks even in year 2 (before exit tax)",
      ),
    ).toBeVisible()
  })

  test("the exit breakdown adds up to the net exit proceeds", async ({
    page,
  }) => {
    await openWithResponse(page, PRIVATE_WINS)
    await compare(page)

    const exit = page.getByTestId("ownership-exit-breakdown")
    await expect(exit.getByRole("row", { name: /Exit value/ })).toContainText(
      "€1,557,967",
    )
    await expect(
      exit.getByRole("row", { name: /Tax on the gain/ }),
    ).toContainText("€88,298")
    await expect(
      exit.getByRole("row", { name: /Distribution tax/ }),
    ).toContainText("€123,875")
    await expect(
      exit.getByRole("row", { name: /Net exit proceeds/ }),
    ).toContainText("€1,345,794")
  })

  test("the GmbH tax inputs are sent with their defaults", async ({ page }) => {
    const bodies = await openWithResponse(page, PRIVATE_WINS)
    await compare(page)
    await expect(page.getByText("Private advantage")).toBeVisible()

    expect(bodies[0]).toMatchObject({
      exit_structure: "asset_deal",
      extended_trade_tax_reduction: true,
    })

    await page.locator("#exitStructure").click()
    await page.getByRole("option", { name: /Share deal/ }).click()
    await page.locator("#extendedTradeTaxReduction").click()
    await page
      .getByRole("button", { name: "Compare ownership structures" })
      .click()

    await expect.poll(() => bodies.length).toBe(2)
    expect(bodies[1]).toMatchObject({
      exit_structure: "share_deal",
      extended_trade_tax_reduction: false,
    })
  })
})
