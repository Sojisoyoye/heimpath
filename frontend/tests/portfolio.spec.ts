/**
 * Portfolio pages against a mocked API (no backend needed): every
 * /api/v1 call is answered by `mockApi`, and a `logged_in` cookie stands in
 * for a real session.
 */

import { expect, type Page, test } from "@playwright/test"

const FLAG_ON = (name: string) => process.env[name] === "true"

test.skip(
  !FLAG_ON("VITE_FEATURE_PORTFOLIO_ENABLED"),
  "Portfolio is hidden in this build",
)
test.use({ storageState: { cookies: [], origins: [] } })

const PROPERTY_ID = "11111111-1111-4111-8111-111111111111"
const CURRENT_YEAR = new Date().getFullYear()

const USER = {
  id: "22222222-2222-4222-8222-222222222222",
  email: "owner@example.com",
  full_name: "Test Owner",
  is_active: true,
  is_superuser: false,
  email_verified: true,
  onboarding_completed: true,
  preferred_language: "en",
  subscription_tier: "free",
}

const PROPERTY = {
  id: PROPERTY_ID,
  address: "Gohliser Str. 12",
  city: "Leipzig",
  postcode: "04155",
  state_code: "SN",
  purchase_price: 645000,
  purchase_date: "2026-08-01",
  square_meters: 82,
  building_year: 1998,
  current_value_estimate: null,
  monthly_rent_target: 2050,
  tenant_name: null,
  lease_start_date: null,
  lease_end_date: null,
  monthly_hausgeld: 290,
  land_share: 20,
  is_vacant: false,
  notes: null,
  journey_id: null,
  created_at: "2026-08-01T10:00:00Z",
}

function txn(i: number, overrides: Record<string, unknown>) {
  return {
    id: `33333333-3333-4333-8333-00000000000${i}`,
    property_id: PROPERTY_ID,
    type: "rent_income",
    amount: 1350,
    date: "2026-09-01",
    category: null,
    description: null,
    is_recurring: false,
    cost_category: null,
    estimated_amount: null,
    recurrence_interval: null,
    last_generated_date: null,
    is_generated: false,
    created_at: "2026-09-01T10:00:00Z",
    ...overrides,
  }
}

const TRANSACTIONS = [
  txn(1, { date: "2026-11-01" }),
  txn(2, {
    type: "hausgeld",
    amount: 290,
    date: "2026-11-01",
    category: "Hausgeld November",
    cost_category: "hausgeld",
  }),
  txn(3, { date: "2026-10-01" }),
  txn(4, { date: "2026-09-01" }),
]

const MONTHS = Array.from({ length: 12 }, (_, i) => {
  const d = new Date(Date.UTC(2025, 11 + i, 1))
  const month = d.toISOString().slice(0, 7)
  const active = i >= 9
  return {
    month,
    income: active ? 1350 : 0,
    expenses: active ? 290 : 0,
    net_cash_flow: active ? 1060 : 0,
  }
})

type Overrides = Record<string, unknown>

async function mockApi(page: Page, overrides: Overrides = {}) {
  const taxYears: number[] = []
  await page.route("**/api/v1/**", async (route) => {
    const url = new URL(route.request().url())
    const path = url.pathname.replace(/^.*\/api\/v1/, "")
    for (const [key, value] of Object.entries(overrides)) {
      if (path === key) return route.fulfill({ json: value })
    }
    if (path === "/users/me") return route.fulfill({ json: USER })
    if (path === "/portfolio/summary") {
      return route.fulfill({
        json: {
          total_properties: 1,
          total_purchase_value: 645000,
          total_current_value: 645000,
          total_income: 4050,
          total_expenses: 870,
          net_cash_flow: 3180,
          vacancy_rate: 0,
          average_gross_yield: 2.51,
        },
      })
    }
    if (path === "/portfolio/performance") {
      return route.fulfill({ json: { months: MONTHS, has_data: true } })
    }
    if (path === "/portfolio/properties") {
      return route.fulfill({ json: { data: [PROPERTY], count: 1 } })
    }
    if (path === `/portfolio/properties/${PROPERTY_ID}`) {
      return route.fulfill({ json: PROPERTY })
    }
    if (path === `/portfolio/properties/${PROPERTY_ID}/transactions`) {
      return route.fulfill({
        json: { data: TRANSACTIONS, count: TRANSACTIONS.length },
      })
    }
    if (path === `/portfolio/properties/${PROPERTY_ID}/cost-summary`) {
      return route.fulfill({
        json: {
          categories: [
            {
              category: "hausgeld",
              actual_total: 870,
              estimated_total: null,
              variance: null,
              variance_percent: null,
              is_over_threshold: false,
            },
          ],
          total_actual: 870,
          total_estimated: null,
          total_variance: null,
          highest_category: "hausgeld",
          alert_categories: [],
          period_start: "2026-09-01",
          period_end: "2026-11-01",
          months_covered: 3,
        },
      })
    }
    if (path === `/portfolio/properties/${PROPERTY_ID}/tax-summary`) {
      const year = Number(url.searchParams.get("year"))
      taxYears.push(year)
      return route.fulfill({
        json: {
          year,
          property_id: PROPERTY_ID,
          gross_rent_income: 4050,
          other_income: 0,
          total_werbungskosten: 3000,
          afa_deduction: 2000,
          afa_rate_percent: 2,
          building_value: 516000,
          land_share_percent: 20,
          net_taxable_income: 1050,
          line_items: [],
        },
      })
    }
    if (route.request().method() === "GET") {
      return route.fulfill({ json: { data: [], count: 0 } })
    }
    return route.fulfill({ json: {} })
  })
  return { taxYears }
}

async function logIn(page: Page, baseURL: string | undefined) {
  await page
    .context()
    .addCookies([
      { name: "logged_in", value: "1", url: baseURL ?? "http://localhost" },
    ])
}

test.describe("portfolio overview", () => {
  test.use({ viewport: { width: 1280, height: 900 } })

  test("KPI bar shows the annualised yield", async ({ page, baseURL }) => {
    await logIn(page, baseURL)
    await mockApi(page)
    await page.goto("/portfolio")

    const yieldCard = page.getByTestId("kpi-average-gross-yield")
    await expect(yieldCard).toContainText("Avg. gross yield (annualised)")
    await expect(yieldCard).toContainText("2.5%")
    await expect(yieldCard).toContainText(
      "Rent from the last 12 months, scaled to a year, ÷ purchase price",
    )
  })

  test("net cash flow card uses a euro icon", async ({ page, baseURL }) => {
    await logIn(page, baseURL)
    await mockApi(page)
    await page.goto("/portfolio")

    const cashFlow = page.getByTestId("kpi-net-cash-flow")
    await expect(cashFlow.locator("svg.lucide-euro")).toHaveCount(1)
    await expect(page.locator("svg.lucide-dollar-sign")).toHaveCount(0)
  })

  test("12-month chart has unique Y-axis labels", async ({ page, baseURL }) => {
    await logIn(page, baseURL)
    await mockApi(page)
    await page.goto("/portfolio")

    const ticks = page.locator(
      ".recharts-yAxis-tick-labels .recharts-cartesian-axis-tick-value",
    )
    await expect(ticks.first()).toBeVisible()
    const labels = (await ticks.allTextContents()).map((t) => t.trim())
    expect(labels.length).toBeGreaterThan(2)
    expect(new Set(labels).size).toBe(labels.length)
  })
})

test.describe("property detail", () => {
  test.use({ viewport: { width: 1280, height: 900 } })

  test("running costs show the monthly average and the period", async ({
    page,
    baseURL,
  }) => {
    await logIn(page, baseURL)
    await mockApi(page)
    await page.goto(`/portfolio/${PROPERTY_ID}`)
    await page.getByRole("tab", { name: "Running costs" }).click()

    const card = page.getByTestId("running-costs-average")
    await expect(card).toContainText("Average monthly running costs")
    await expect(card).toContainText("€290")
    await expect(card).toContainText(
      "€870 recorded over 3 months (Sep–Nov 2026)",
    )
    await expect(page.getByText("Total Monthly Nebenkosten")).toHaveCount(0)
  })

  test("running costs with a single month", async ({ page, baseURL }) => {
    await logIn(page, baseURL)
    await mockApi(page, {
      [`/portfolio/properties/${PROPERTY_ID}/cost-summary`]: {
        categories: [
          {
            category: "hausgeld",
            actual_total: 290,
            estimated_total: null,
            variance: null,
            variance_percent: null,
            is_over_threshold: false,
          },
        ],
        total_actual: 290,
        total_estimated: null,
        total_variance: null,
        highest_category: "hausgeld",
        alert_categories: [],
        period_start: "2026-11-01",
        period_end: "2026-11-01",
        months_covered: 1,
      },
    })
    await page.goto(`/portfolio/${PROPERTY_ID}`)
    await page.getByRole("tab", { name: "Running costs" }).click()

    const card = page.getByTestId("running-costs-average")
    await expect(card).toContainText("€290")
    await expect(card).toContainText("€290 recorded in Nov 2026")
  })

  test("Anlage V lists the current year as YTD and keeps the info text inline", async ({
    page,
    baseURL,
  }) => {
    await logIn(page, baseURL)
    const { taxYears } = await mockApi(page)
    await page.goto(`/portfolio/${PROPERTY_ID}`)
    await page.getByRole("tab", { name: "Tax summary" }).click()

    // Defaults to the last completed year (the one you file for).
    await expect.poll(() => taxYears).toContain(CURRENT_YEAR - 1)
    const ytd = page.getByRole("button", { name: `${CURRENT_YEAR} (YTD)` })
    await expect(ytd).toBeVisible()
    await ytd.click()
    await expect.poll(() => taxYears).toContain(CURRENT_YEAR)

    const info = page.getByTestId("anlage-v-info")
    const description = info.locator("[data-slot=alert-description]")
    await expect(description.locator(":scope > *")).toHaveCount(1)
    await expect(description.locator(":scope > p strong")).toHaveCount(3)
  })
})

test.describe("transactions on a phone", () => {
  test.use({ viewport: { width: 390, height: 844 } })

  test("render as cards without horizontal overflow", async ({
    page,
    baseURL,
  }) => {
    await logIn(page, baseURL)
    await mockApi(page)
    await page.goto(`/portfolio/${PROPERTY_ID}`)

    const cards = page.getByTestId("transaction-card")
    await expect(cards).toHaveCount(TRANSACTIONS.length)
    await expect(cards.first()).toContainText("Nov 1, 2026")
    await expect(cards.first()).toContainText("Rent income")
    await expect(cards.first()).toContainText("+€1,350.00")
    await expect(
      cards.nth(1).getByRole("button", { name: "Delete transaction" }),
    ).toBeVisible()
    await expect(page.getByTestId("transaction-table")).toBeHidden()

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    )
    expect(overflow).toBeLessThanOrEqual(0)
  })

  test("show the table from the sm breakpoint", async ({ page, baseURL }) => {
    await page.setViewportSize({ width: 800, height: 900 })
    await logIn(page, baseURL)
    await mockApi(page)
    await page.goto(`/portfolio/${PROPERTY_ID}`)

    await expect(page.getByTestId("transaction-table")).toBeVisible()
    await expect(page.getByTestId("transaction-card").first()).toBeHidden()
  })
})
