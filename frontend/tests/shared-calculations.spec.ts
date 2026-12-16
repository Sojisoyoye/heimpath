/**
 * Shared calculation links E2E Test
 *
 * Sharing is opt-in: saving keeps a calculation private until its owner
 * clicks "Create share link". The link opens a public, read-only page under
 * /shared/... for visitors without an account, shows only the public view
 * of the calculation, and stops working after "Stop sharing". Shares are
 * created as the logged-in superuser and opened in a fresh, logged-out
 * browser context.
 */

import {
  type APIRequestContext,
  type Browser,
  expect,
  type Page,
  test,
} from "@playwright/test"

// Direct API calls below are authenticated by the session cookie, so they
// need the same CSRF header the app's API client sends.
test.use({ extraHTTPHeaders: { "X-Requested-With": "XMLHttpRequest" } })

const ADVANCED_ENABLED =
  process.env.VITE_FEATURE_ADVANCED_CALCULATORS_ENABLED === "true"

const LOGGED_OUT = { storageState: { cookies: [], origins: [] } }

const FINANCING_INPUT = {
  employment_status: "permanent",
  employment_years: 4,
  monthly_net_income: 4321,
  monthly_debt: 155,
  available_down_payment: 80000,
  schufa_rating: "good",
  residency_status: "eu_citizen",
}

/** The only keys a shared financing assessment may return. */
const FINANCING_PUBLIC_KEYS = [
  "created_at",
  "likelihood_label",
  "max_loan_band",
  "name",
  "total_score",
]

const EVALUATION_INPUT = {
  name: "Shared flat check",
  inputs: {
    property_info: {
      address: "Sonnenallee 100, 12045 Berlin",
      square_meters: 60,
      purchase_price: 300000,
    },
    rent: {
      rent_per_sqm: 12,
      personal_taxable_income: 87654,
      marginal_tax_rate_percent: 42,
    },
    operating_costs: {},
    financing: { loan_percent: 80 },
  },
}

const OWNERSHIP_INPUT = {
  num_properties: 3,
  annual_rental_income: 60000,
  personal_marginal_tax_rate: 42,
  annual_appreciation: 2,
  holding_period: 15,
  total_property_value: 1200000,
}

/** Save a record and opt in to sharing via the API; returns the share id. */
async function createShare(
  request: APIRequestContext,
  path: string,
  data: Record<string, unknown>,
): Promise<string> {
  const saved = await request.post(`/api/v1${path}`, { data })
  expect(saved.status()).toBe(201)
  const { id, share_id: shareIdOnSave } = (await saved.json()) as {
    id: string
    share_id: string | null
  }
  expect(shareIdOnSave).toBeNull()

  const shared = await request.post(`/api/v1${path}/${id}/share`)
  expect(shared.status()).toBe(200)
  return ((await shared.json()) as { share_id: string }).share_id
}

/** Run `fn` with a fresh logged-out page; the context is always closed. */
async function asVisitor(browser: Browser, fn: (page: Page) => Promise<void>) {
  const context = await browser.newContext(LOGGED_OUT)
  try {
    await fn(await context.newPage())
  } finally {
    await context.close()
  }
}

async function expectNoindex(page: Page) {
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
    "content",
    /noindex/,
  )
}

test.describe("creating, opening and revoking a share link", () => {
  test("hidden cost share is opt-in, public and revocable", async ({
    page,
    browser,
  }) => {
    const name = `Shared costs ${Math.random().toString(36).slice(2, 8)}`

    await page.goto("/calculators?tab=costs")
    await page.locator("#propertyPrice").fill("400000")
    await page.getByRole("button", { name: "Show my total cost" }).click()
    await expect(page.getByText("Total cost of ownership")).toBeVisible()

    await page.getByLabel("Calculation name").fill(name)
    await page.getByRole("button", { name: "Save calculation" }).click()

    // Saving alone creates no link: the owner has to opt in. The record
    // has two controls: one under the result, one in the saved list.
    const listItem = page.getByRole("listitem").filter({ hasText: name })
    await expect(
      listItem.getByRole("button", { name: "Create share link" }),
    ).toBeVisible()
    await expect(listItem.getByLabel("Share link")).toHaveCount(0)
    await expect(
      page.getByText("Anyone with this link can see").first(),
    ).toBeVisible()

    // Create from the result section (the first control on the page)
    await page
      .getByRole("button", { name: "Create share link" })
      .first()
      .click()
    const shareInput = page.getByLabel("Share link").first()
    await expect(shareInput).toHaveValue(/\/shared\/hidden-costs\/[\w-]+$/)
    await expect(shareInput).toBeFocused()
    const shareUrl = await shareInput.inputValue()
    const linkInputs = page.locator(`input[value="${shareUrl}"]`)
    // The saved list shows the same link without a reload
    await expect(listItem.getByLabel("Share link")).toHaveValue(shareUrl)
    await expect(linkInputs).toHaveCount(2)

    await asVisitor(browser, async (visitor) => {
      await visitor.goto(shareUrl)
      await expect(visitor).toHaveURL(shareUrl)
      await expect(visitor.getByRole("heading", { name })).toBeVisible()
      await expect(visitor.getByText("read-only view")).toBeVisible()
      await expect(visitor.getByText("Total cost of ownership")).toBeVisible()
      await expect(visitor.getByText("€400,000").first()).toBeVisible()
      await expect(visitor.getByTestId("legal-disclaimer")).toHaveAttribute(
        "data-variant",
        "tax",
      )
      await expect(
        visitor.getByRole("link", {
          name: "Check your own apartment for free",
        }),
      ).toBeVisible()
      await expect(
        visitor.getByRole("button", { name: "Save calculation" }),
      ).toHaveCount(0)
      await expectNoindex(visitor)
    })

    // Stop sharing from the saved list, with a confirm step
    await listItem.getByRole("button", { name: "Stop sharing" }).click()
    await listItem.getByRole("button", { name: "Cancel" }).click()
    await expect(linkInputs).toHaveCount(2)
    await listItem.getByRole("button", { name: "Stop sharing" }).click()
    await listItem.getByRole("button", { name: "Yes, stop sharing" }).click()
    // Neither control keeps showing the dead link
    await expect(linkInputs).toHaveCount(0)
    // Focus moves to the button that replaces the link
    await expect(
      listItem.getByRole("button", { name: "Create share link" }),
    ).toBeFocused()

    await asVisitor(browser, async (visitor) => {
      await visitor.goto(shareUrl)
      await expect(
        visitor.getByRole("heading", { name: "Shared calculation not found" }),
      ).toBeVisible()
    })
  })

  test("financing share shows no personal inputs", async ({
    page,
    browser,
  }) => {
    const shareId = await createShare(page.request, "/financing/eligibility", {
      ...FINANCING_INPUT,
      name: "Shared financing check",
    })

    const json = (await (
      await page.request.get(`/api/v1/financing/eligibility/share/${shareId}`)
    ).json()) as Record<string, unknown>
    expect(Object.keys(json).sort()).toEqual(FINANCING_PUBLIC_KEYS)
    expect(json.max_loan_band).toMatch(/^€\d[\d,]*k?–€[\d,]+k$/)

    await asVisitor(browser, async (visitor) => {
      await visitor.goto(`/shared/financing/${shareId}`)

      await expect(
        visitor.getByRole("heading", { name: "Shared financing check" }),
      ).toBeVisible()
      await expect(visitor.getByText("Max Loan Estimate")).toBeVisible()
      await expect(
        visitor.getByText(json.max_loan_band as string),
      ).toBeVisible()
      await expect(visitor.getByTestId("legal-disclaimer")).toHaveAttribute(
        "data-variant",
        "financial",
      )
      await expectNoindex(visitor)

      const text = await visitor.locator("main").innerText()
      for (const needle of [
        "4.321",
        "4,321",
        "Monthly Net Income",
        "Monthly Debt",
        "EU Citizen",
        "709-775",
        "Strengths",
        "Areas for Improvement",
        "Score Breakdown",
        "Document Checklist",
      ]) {
        expect(text, needle).not.toContain(needle)
      }
    })
  })
})

test.describe("property evaluation share", () => {
  test("is opt-in from the saved list and hides address and tax", async ({
    page,
    browser,
  }) => {
    const saved = await page.request.post(
      "/api/v1/calculators/property-evaluations",
      { data: EVALUATION_INPUT },
    )
    expect(saved.status()).toBe(201)
    const { id, share_id: shareIdOnSave } = (await saved.json()) as {
      id: string
      share_id: string | null
    }
    expect(shareIdOnSave).toBeNull()

    try {
      await page.goto("/calculators?tab=property-evaluation")
      const item = page
        .getByRole("listitem")
        .filter({ hasText: EVALUATION_INPUT.name })
        .first()
      await expect(item.getByText("The address, your income")).toBeVisible()
      await item.getByRole("button", { name: "Create share link" }).click()
      const shareInput = item.getByLabel("Share link")
      await expect(shareInput).toHaveValue(/\/shared\/evaluation\/[\w-]+$/)
      const shareUrl = await shareInput.inputValue()

      await asVisitor(browser, async (visitor) => {
        await visitor.goto(shareUrl)
        await expect(
          visitor.getByRole("heading", { name: EVALUATION_INPUT.name }),
        ).toBeVisible()
        await expect(visitor.getByText("€300,000").first()).toBeVisible()
        await expect(
          visitor.getByText("Monthly Cashflow (before tax)"),
        ).toBeVisible()
        await expectNoindex(visitor)
        const text = await visitor.locator("main").innerText()
        for (const needle of [
          "Sonnenallee",
          "12045",
          "87.654",
          "87,654",
          "42.00%",
        ]) {
          expect(text, needle).not.toContain(needle)
        }
      })

      await item.getByRole("button", { name: "Stop sharing" }).click()
      await item.getByRole("button", { name: "Yes, stop sharing" }).click()
      await expect(
        item.getByRole("button", { name: "Create share link" }),
      ).toBeFocused()
      await asVisitor(browser, async (visitor) => {
        await visitor.goto(shareUrl)
        await expect(
          visitor.getByRole("heading", {
            name: "Shared calculation not found",
          }),
        ).toBeVisible()
      })
    } finally {
      await page.request.delete(
        `/api/v1/calculators/property-evaluations/${id}`,
      )
    }
  })
})

test.describe("ownership comparison share", () => {
  test("respects the advanced calculators flag", async ({ page, browser }) => {
    const shareId = await createShare(
      page.request,
      "/calculators/ownership-comparison",
      { ...OWNERSHIP_INPUT, name: "Shared GmbH check" },
    )
    const json = (await (
      await page.request.get(
        `/api/v1/calculators/ownership-comparison/share/${shareId}`,
      )
    ).json()) as Record<string, unknown>
    expect(Object.keys(json).sort()).toEqual([
      "advantage_percent",
      "breakeven_year",
      "created_at",
      "name",
      "recommendation",
      "recommended_structure",
    ])

    await asVisitor(browser, async (visitor) => {
      await visitor.goto(`/shared/ownership/${shareId}`)

      if (ADVANCED_ENABLED) {
        await expect(
          visitor.getByRole("heading", { name: "Shared GmbH check" }),
        ).toBeVisible()
        await expect(
          visitor.getByText("Advantage in total wealth"),
        ).toBeVisible()
        // The break-even year is rental cash flow only, before exit tax, and
        // only shown when the GmbH comes out ahead at exit.
        await expect(visitor.getByText("GmbH breaks even")).toHaveCount(0)
        if (json.recommended_structure === "gmbh" && json.breakeven_year) {
          await expect(
            visitor.getByText("GmbH cash flow breaks even (before exit tax)"),
          ).toBeVisible()
        } else {
          await expect(visitor.getByText(/breaks even/)).toHaveCount(0)
        }
        await expect(visitor.getByTestId("legal-disclaimer")).toHaveAttribute(
          "data-variant",
          "tax",
        )
        // Relative results only: no euro amounts or assumptions
        const text = await visitor.locator("main").innerText()
        for (const needle of [
          "€",
          "1.200.000",
          "1,200,000",
          "Holding Period",
          "Appreciation",
        ]) {
          expect(text, needle).not.toContain(needle)
        }
      } else {
        await expect(
          visitor.getByRole("heading", { name: "Not available" }),
        ).toBeVisible()
        await expect(visitor.getByText("Shared GmbH check")).toHaveCount(0)
      }
    })
  })
})

test.describe("copying a share link", () => {
  test("shows an error toast when the clipboard is unavailable", async ({
    page,
  }) => {
    const name = `Copy fails ${Math.random().toString(36).slice(2, 8)}`
    const saved = await page.request.post("/api/v1/calculators/hidden-costs", {
      data: {
        name,
        property_price: 300000,
        state_code: "BE",
        property_type: "apartment",
      },
    })
    expect(saved.status()).toBe(201)
    const { id } = (await saved.json()) as { id: string }
    await page.request.post(`/api/v1/calculators/hidden-costs/${id}/share`)

    await page.addInitScript(() => {
      Object.defineProperty(navigator, "clipboard", {
        configurable: true,
        value: { writeText: () => Promise.reject(new Error("denied")) },
      })
    })
    try {
      await page.goto("/calculators?tab=costs")
      const item = page.getByRole("listitem").filter({ hasText: name })
      await item.getByRole("button", { name: "Copy", exact: true }).click()
      await expect(
        page.getByText(
          "Could not copy the link. Select it and copy it manually.",
        ),
      ).toBeVisible()
    } finally {
      await page.request.delete(`/api/v1/calculators/hidden-costs/${id}`)
    }
  })
})

test.describe("invalid share links", () => {
  test.use(LOGGED_OUT)

  for (const kind of ["hidden-costs", "financing", "evaluation"]) {
    test(`unknown ${kind} id shows not found`, async ({ page }) => {
      await page.goto(`/shared/${kind}/doesNotExist1`)

      await expect(
        page.getByRole("heading", { name: "Shared calculation not found" }),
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

  test("legacy ?share= link no longer leads to a shared page", async ({
    page,
  }) => {
    await page.goto("/calculators?share=Legacy_Id-12")
    await expect(page).not.toHaveURL(/\/shared\//)
  })
})
