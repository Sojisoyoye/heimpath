/**
 * Saved calculation links E2E Test
 *
 * Saving a calculation creates a "saved" notification that links to
 * /calculators?tab=<tab>&saved=<id>. The link opens the calculator with the
 * saved numbers and result. A deleted or unknown id leaves the calculator
 * empty with a short note. Records are saved via the API as the logged-in
 * superuser.
 */

import { type APIRequestContext, expect, test } from "@playwright/test"

// Direct API calls below are authenticated by the session cookie, so they
// need the same CSRF header the app's API client sends.
test.use({ extraHTTPHeaders: { "X-Requested-With": "XMLHttpRequest" } })

const ADVANCED_ENABLED =
  process.env.VITE_FEATURE_ADVANCED_CALCULATORS_ENABLED === "true"

const MISSING_NOTE = "That saved calculation no longer exists."

/** Save a record via the API; returns its id. */
async function save(
  request: APIRequestContext,
  path: string,
  data: Record<string, unknown>,
): Promise<string> {
  const saved = await request.post(`/api/v1${path}`, { data })
  expect(saved.status()).toBe(201)
  return ((await saved.json()) as { id: string }).id
}

test.describe("hidden costs", () => {
  test("the link opens the saved calculation with its result", async ({
    page,
  }) => {
    const id = await save(page.request, "/calculators/hidden-costs", {
      name: `Linked costs ${Math.random().toString(36).slice(2, 8)}`,
      property_price: 432000,
      state_code: "HH",
      property_type: "apartment",
      include_agent: false,
      renovation_level: "none",
      include_moving: false,
    })

    await page.goto(`/calculators?tab=costs&saved=${id}`)

    await expect(page.locator("#propertyPrice")).toHaveValue("432,000")
    await expect(page.locator("#hc-state")).toContainText("Hamburg")
    await expect(page.locator("#includeAgent")).not.toBeChecked()
    await expect(page.locator("#includeMoving")).not.toBeChecked()
    await expect(page.getByTestId("hidden-costs-key-numbers")).toBeVisible()
    await expect(page.getByText("For a property in Hamburg")).toBeVisible()
    await expect(page.getByTestId("saved-link-note")).toHaveCount(0)
  })

  test("an unknown id shows the empty calculator with a note", async ({
    page,
  }) => {
    await page.goto(`/calculators?tab=costs&saved=${crypto.randomUUID()}`)

    await expect(page.getByText(MISSING_NOTE)).toBeVisible()
    await expect(page.locator("#propertyPrice")).toHaveValue("")
    await expect(page.getByTestId("hidden-costs-key-numbers")).toHaveCount(0)
  })

  test("a malformed id is ignored", async ({ page }) => {
    await page.goto("/calculators?tab=costs&saved=not-a-uuid")

    await expect(page.locator("#propertyPrice")).toHaveValue("")
    await expect(page.getByTestId("saved-link-note")).toHaveCount(0)
  })
})

test.describe("ROI", () => {
  test("the link starts the evaluation from the saved price", async ({
    page,
  }) => {
    const id = await save(page.request, "/calculators/roi", {
      purchase_price: 287000,
      down_payment: 60000,
      monthly_rent: 1150,
      monthly_expenses: 200,
      annual_appreciation: 2,
      vacancy_rate: 5,
      mortgage_rate: 4,
      mortgage_term: 25,
    })

    await page.goto(`/calculators?tab=roi&saved=${id}`)

    await expect(page.locator("#purchasePrice")).toHaveValue("287,000")
    await expect(page.getByTestId("saved-link-note")).toHaveCount(0)
  })

  test("an unknown id shows the evaluation with a note", async ({ page }) => {
    await page.goto(`/calculators?tab=roi&saved=${crypto.randomUUID()}`)

    await expect(page.getByText(MISSING_NOTE)).toBeVisible()
    await expect(page.getByTestId("evaluation-inputs")).toBeVisible()
  })
})

test.describe("ownership comparison", () => {
  test("the link opens the saved comparison with its result", async ({
    page,
  }) => {
    test.skip(!ADVANCED_ENABLED, "advanced calculators are disabled")
    const id = await save(page.request, "/calculators/ownership-comparison", {
      num_properties: 4,
      annual_rental_income: 60000,
      personal_marginal_tax_rate: 42,
      annual_appreciation: 2,
      holding_period: 17,
      total_property_value: 1200000,
    })

    await page.goto(`/calculators?tab=ownership&saved=${id}`)

    await expect(page.locator("#numProperties")).toHaveValue("4")
    await expect(page.locator("#holdingPeriod")).toHaveValue("17")
    await expect(page.getByText("Year-by-Year Projections")).toBeVisible()
  })

  test("with the flag off, the link falls back to the hub", async ({
    page,
  }) => {
    test.skip(ADVANCED_ENABLED, "advanced calculators are enabled")
    await page.goto(`/calculators?tab=ownership&saved=${crypto.randomUUID()}`)

    await expect(
      page.getByRole("heading", { name: "Calculators", level: 1 }),
    ).toBeVisible()
    await expect(page).not.toHaveURL(/saved=/)
  })
})
