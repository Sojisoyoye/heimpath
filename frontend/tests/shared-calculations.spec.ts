/**
 * Shared calculation links E2E Test
 *
 * Saved calculations get a public, read-only page under /shared/... that a
 * recipient without an account can open. Old links that pointed at
 * /calculators?share=<id> (and financingShare / ownershipShare) redirect
 * there before the auth guard. Shares are created as the logged-in
 * superuser and opened in a fresh, logged-out browser context.
 */

import {
  type APIRequestContext,
  type Browser,
  expect,
  type Page,
  test,
} from "@playwright/test"

const ADVANCED_ENABLED =
  process.env.VITE_FEATURE_ADVANCED_CALCULATORS_ENABLED === "true"

const LOGGED_OUT = { storageState: { cookies: [], origins: [] } }

const FINANCING_INPUT = {
  employment_status: "permanent",
  employment_years: 4,
  monthly_net_income: 4200,
  monthly_debt: 150,
  available_down_payment: 80000,
  schufa_rating: "good",
  residency_status: "eu_citizen",
}

const OWNERSHIP_INPUT = {
  num_properties: 3,
  annual_rental_income: 60000,
  personal_marginal_tax_rate: 42,
  annual_appreciation: 2,
  holding_period: 15,
  total_property_value: 1200000,
}

/** Create a saved record via the API as the logged-in user; returns share_id. */
async function createShare(
  request: APIRequestContext,
  path: string,
  data: Record<string, unknown>,
): Promise<string> {
  const response = await request.post(`/api/v1${path}`, { data })
  expect(response.status()).toBe(201)
  const body = (await response.json()) as { share_id: string }
  return body.share_id
}

/** Open a fresh logged-out page (no auth cookies, no local storage). */
async function newLoggedOutPage(browser: Browser): Promise<Page> {
  const context = await browser.newContext(LOGGED_OUT)
  return context.newPage()
}

async function expectNoindex(page: Page) {
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
    "content",
    /noindex/,
  )
}

test.describe("creating and opening a share link", () => {
  test("hidden cost share opens read-only for a logged-out visitor", async ({
    page,
    browser,
  }) => {
    const name = `Shared costs ${Math.random().toString(36).slice(2, 8)}`

    await page.goto("/calculators?tab=costs")
    await page.locator("#propertyPrice").fill("400000")
    await page.getByRole("button", { name: "Calculate" }).click()
    await expect(page.getByText("Total Cost of Ownership")).toBeVisible()

    await page.getByLabel("Calculation name").fill(name)
    await page.getByRole("button", { name: "Save Calculation" }).click()

    const shareInput = page.getByLabel("Share link")
    await expect(shareInput).toHaveValue(/\/shared\/hidden-costs\/[\w-]+$/)
    const shareUrl = await shareInput.inputValue()

    const visitor = await newLoggedOutPage(browser)
    await visitor.goto(shareUrl)

    await expect(visitor).toHaveURL(shareUrl)
    await expect(visitor.getByRole("heading", { name })).toBeVisible()
    await expect(visitor.getByText("read-only view")).toBeVisible()
    await expect(visitor.getByText("Total Cost of Ownership")).toBeVisible()
    await expect(visitor.getByText("400.000 €").first()).toBeVisible()

    const disclaimer = visitor.getByTestId("legal-disclaimer")
    await expect(disclaimer).toHaveAttribute("data-variant", "tax")
    await expect(
      visitor.getByRole("link", { name: "Create a free account" }),
    ).toBeVisible()
    // Read-only: no save controls for the visitor
    await expect(
      visitor.getByRole("button", { name: "Save Calculation" }),
    ).toHaveCount(0)
    await expectNoindex(visitor)
  })

  test("financing share opens for a logged-out visitor", async ({
    page,
    browser,
  }) => {
    const shareId = await createShare(page.request, "/financing/eligibility", {
      ...FINANCING_INPUT,
      name: "Shared financing check",
    })

    const visitor = await newLoggedOutPage(browser)
    await visitor.goto(`/shared/financing/${shareId}`)

    await expect(
      visitor.getByRole("heading", { name: "Shared financing check" }),
    ).toBeVisible()
    await expect(visitor.getByText("Score Breakdown")).toBeVisible()
    await expect(visitor.getByText("Max Loan Estimate")).toBeVisible()
    await expect(visitor.getByTestId("legal-disclaimer")).toHaveAttribute(
      "data-variant",
      "financial",
    )
    await expectNoindex(visitor)
  })
})

test.describe("ownership comparison share", () => {
  test("respects the advanced calculators flag", async ({ page, browser }) => {
    const shareId = await createShare(
      page.request,
      "/calculators/ownership-comparison",
      { ...OWNERSHIP_INPUT, name: "Shared GmbH check" },
    )

    const visitor = await newLoggedOutPage(browser)
    await visitor.goto(`/shared/ownership/${shareId}`)

    if (ADVANCED_ENABLED) {
      await expect(
        visitor.getByRole("heading", { name: "Shared GmbH check" }),
      ).toBeVisible()
      await expect(visitor.getByText("Year-by-Year Projections")).toBeVisible()
      await expect(visitor.getByTestId("legal-disclaimer")).toHaveAttribute(
        "data-variant",
        "tax",
      )
    } else {
      await expect(
        visitor.getByRole("heading", { name: "Not available" }),
      ).toBeVisible()
      await expect(visitor.getByText("Shared GmbH check")).toHaveCount(0)
    }
  })
})

test.describe("legacy share links", () => {
  test.use(LOGGED_OUT)

  const LEGACY_LINKS = [
    { param: "share", path: "/shared/hidden-costs/" },
    { param: "financingShare", path: "/shared/financing/" },
    { param: "ownershipShare", path: "/shared/ownership/" },
  ] as const

  for (const link of LEGACY_LINKS) {
    test(`/calculators?${link.param}= redirects to ${link.path}`, async ({
      page,
    }) => {
      await page.goto(`/calculators?${link.param}=Legacy_Id-12`)
      await expect(page).toHaveURL(`${link.path}Legacy_Id-12`)
    })
  }

  test("legacy link shows the shared result, not the login page", async ({
    browser,
    page,
  }) => {
    const owner = await browser.newContext({
      storageState: "playwright/.auth/user.json",
    })
    const shareId = await createShare(owner.request, "/financing/eligibility", {
      ...FINANCING_INPUT,
      name: "Legacy financing link",
    })
    await owner.close()

    await page.goto(`/calculators?financingShare=${shareId}`)

    await expect(page).toHaveURL(`/shared/financing/${shareId}`)
    await expect(
      page.getByRole("heading", { name: "Legacy financing link" }),
    ).toBeVisible()
  })
})

test.describe("invalid share links", () => {
  test.use(LOGGED_OUT)

  for (const kind of ["hidden-costs", "financing", "evaluation"]) {
    test(`unknown ${kind} id shows not found`, async ({ page }) => {
      await page.goto(`/shared/${kind}/doesNotExist1`)

      await expect(
        page.getByRole("heading", { name: /not found/i }),
      ).toBeVisible()
      await expect(page).not.toHaveURL(/\/login/)
    })
  }

  test("malformed id is rejected without calling the API", async ({ page }) => {
    const apiCalls: string[] = []
    page.on("request", (request) => {
      if (request.url().includes("/api/")) apiCalls.push(request.url())
    })

    await page.goto("/shared/hidden-costs/..%2F..%2Fusers%2Fme")

    await expect(
      page.getByRole("heading", { name: "Shared calculation not found" }),
    ).toBeVisible()
    expect(apiCalls).toEqual([])
  })
})
