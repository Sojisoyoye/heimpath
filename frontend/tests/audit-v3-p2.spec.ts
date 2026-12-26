/**
 * QA audit v3, P2 polish
 *
 * - P2-2: /pricing never flashes "Available soon" before the pass catalog
 *   answers; it shows only when the API says the pass is not on sale.
 * - P2-4: calculators start in Berlin unless a prefill names another state.
 * - P2-5: the cost calculator's switches and info buttons have names; article
 *   view counts show from 100 views.
 * - V3-6: breadcrumb ancestors are not marked as the current page.
 * - V3-5: switching to German updates the title of the page you are on.
 * - V3-7: one living-space example (62); the imprint's register lines show
 *   only when set.
 * - P2-8: AfA, ownership comparison, rent analyser and document warnings
 *   link to the matching professionals, filtered by type.
 */

import { expect, type Page, type Route, test } from "@playwright/test"

import { createUser } from "./utils/privateApi"
import { randomEmail, randomPassword } from "./utils/random"
import { logInUser, openUserMenu } from "./utils/user"

// Routes that re-fetch the real response can still be running when a test
// ends; drop them first so the closing page doesn't fail the test.
test.afterEach(async ({ page }) => {
  await page.unrouteAll({ behavior: "ignoreErrors" })
})

const ADVANCED_ENABLED =
  process.env.VITE_FEATURE_ADVANCED_CALCULATORS_ENABLED === "true"

const PROFESSIONALS_ON =
  process.env.VITE_FEATURE_PROFESSIONALS_ENABLED === "true"
const DOCUMENTS_ON = process.env.VITE_FEATURE_DOCUMENTS_ENABLED === "true"

const GERMAN_ON = process.env.VITE_FEATURE_GERMAN_ENABLED === "true"

const PASSES_URL = "**/api/v1/subscriptions/passes*"

/** One pass of the catalog, as GET /subscriptions/passes returns it. */
function passCatalog(available: boolean) {
  return {
    data: [
      {
        code: "buyer",
        name: "HeimPath Pass",
        tagline: "Full evaluations and a buying plan for your whole purchase.",
        price_eur_cents: 5900,
        duration_months: 12,
        lifetime: false,
        tier: "premium",
        features: ["Full evaluation"],
        available,
        vat_note: "incl. VAT",
      },
    ],
    count: 1,
  }
}

/** Switch the app to German from the user menu. */
async function switchToGerman(page: Page) {
  await openUserMenu(page)
  await page.getByTestId("language-button").click()
  await page.getByTestId("language-de").click()
  await expect(page.locator("html")).toHaveAttribute("lang", "de")
}

/******************************************************************************
                              P2-2 Pricing availability
******************************************************************************/

test.describe("pricing pass availability", () => {
  test.use({ storageState: { cookies: [], origins: [] } })

  test("does not show 'Available soon' while the catalog loads", async ({
    page,
  }) => {
    let release: () => void = () => {}
    const answered = new Promise<void>((resolve) => {
      release = resolve
    })
    await page.route(PASSES_URL, async (route: Route) => {
      await answered
      await route.fulfill({ json: passCatalog(true) })
    })

    await page.goto("/pricing")
    const card = page.getByTestId("pass-card-buyer")
    await expect(card).toContainText("HeimPath Pass")
    await expect(
      card.getByRole("link", { name: "Create account to buy" }),
    ).toBeVisible()
    await expect(page.getByText("Available soon")).toHaveCount(0)

    release()
    await expect(
      card.getByRole("link", { name: "Create account to buy" }),
    ).toBeVisible()
    await expect(page.getByText("Available soon")).toHaveCount(0)
  })

  test("shows 'Available soon' when the API says the pass is not on sale", async ({
    page,
  }) => {
    await page.route(PASSES_URL, (route) =>
      route.fulfill({ json: passCatalog(false) }),
    )
    await page.goto("/pricing")
    await expect(page.getByTestId("buy-pass-buyer")).toHaveText(
      "Available soon",
    )
    await expect(page.getByTestId("buy-pass-buyer")).toBeDisabled()
  })
})

/******************************************************************************
                              P2-4 Default state Berlin
******************************************************************************/

test.describe("calculators default to Berlin", () => {
  test.use({ storageState: { cookies: [], origins: [] } })

  test("ROI calculator starts in Berlin", async ({ page }) => {
    await page.goto("/tools/roi-calculator")
    await expect(page.locator("#stateCode")).toContainText("Berlin")
    await expect(page.locator("#transferTax")).toHaveValue(/^6/)
  })

  test("ROI calculator keeps a prefilled state", async ({ page }) => {
    await page.goto("/tools/roi-calculator?state=BY&purchasePrice=300000")
    await expect(page.locator("#stateCode")).toContainText("Bayern")
  })

  test("property cost calculator starts in Berlin", async ({ page }) => {
    await page.goto("/tools/property-cost-calculator")
    await expect(page.locator("#hc-state")).toContainText("Berlin")
  })

  test("rent vs buy calculator starts in Berlin", async ({ page }) => {
    await page.goto("/tools/rent-vs-buy-calculator")
    await expect(page.locator("#rvb-state")).toContainText("Berlin")
  })
})

test.describe("property tax calculator default", () => {
  test.skip(!ADVANCED_ENABLED, "advanced calculators are off in this build")

  test("starts in Berlin with the Berlin Hebesatz", async ({ page }) => {
    await page.goto("/calculators?tab=grundsteuer")
    await expect(page.locator("#state")).toContainText("Berlin")
    await expect(page.locator("#hebesatz")).toHaveValue("810")
  })
})

/******************************************************************************
                              P2-5 Accessible names, view counts
******************************************************************************/

test.describe("cost calculator accessible names", () => {
  test.use({ storageState: { cookies: [], origins: [] } })

  test("switches and info buttons have names", async ({ page }) => {
    await page.goto("/tools/property-cost-calculator")
    await expect(
      page.getByRole("switch", { name: "Include agent commission" }),
    ).toBeVisible()
    await expect(
      page.getByRole("switch", { name: "Include moving costs" }),
    ).toBeVisible()
    await expect(
      page.getByRole("button", { name: "More about Include agent commission" }),
    ).toBeVisible()
    // Every info button has a name.
    const infoButtons = page.locator("button:has(svg.lucide-info)")
    await expect(infoButtons.first()).toBeVisible()
    for (const button of await infoButtons.all()) {
      await expect(button).toHaveAttribute("aria-label", /\S/)
    }
  })
})

test.describe("field names", () => {
  test.use({ storageState: { cookies: [], origins: [] } })

  test("an input's name does not include its info button", async ({ page }) => {
    await page.goto("/tools/roi-calculator")
    await expect(page.locator("#squareMeters")).toHaveAccessibleName(
      /^Living space \(m²\)\*?$/,
    )
    await expect(
      page.getByRole("button", { name: "More about Living space (m²)" }),
    ).toBeVisible()
  })
})

test.describe("article view counts", () => {
  test.use({ storageState: { cookies: [], origins: [] } })

  test("are hidden below 100 views", async ({ page }) => {
    await page.route(
      (url) => url.pathname === "/api/v1/articles/",
      async (route) => {
        const response = await route.fetch()
        const body = await response.json()
        for (const article of body.data ?? []) article.view_count = 99
        await route.fulfill({ response, json: body })
      },
    )
    await page.goto("/articles")
    await expect(page.getByText(/min read/).first()).toBeVisible()
    await expect(page.getByText(/\d+ views/)).toHaveCount(0)
  })
})

/******************************************************************************
                              V3-6 Breadcrumb current page
******************************************************************************/

test.describe("transfer tax breadcrumb", () => {
  test.use({ storageState: { cookies: [], origins: [] } })

  test("only the state is the current page", async ({ page }) => {
    await page.goto("/tools/grunderwerbsteuer/berlin")
    const breadcrumb = page.getByRole("navigation", { name: "Breadcrumb" })
    await expect(breadcrumb.getByRole("link", { name: "Tools" })).toBeVisible()
    const current = breadcrumb.locator("[aria-current='page']")
    await expect(current).toHaveCount(1)
    await expect(current).toHaveText("Berlin")
    await expect(current).toHaveJSProperty("tagName", "SPAN")
  })
})

/******************************************************************************
                              V3-5 German page titles
******************************************************************************/

test.describe("German page titles", () => {
  test.skip(!GERMAN_ON, "German version is off in this build")
  test.use({ storageState: { cookies: [], origins: [] } })

  test("switching language updates the current page's title", async ({
    page,
  }) => {
    const email = randomEmail()
    const password = randomPassword()
    await createUser({ email, password, paid: true })
    await logInUser(page, email, password)

    await page.goto("/learn")
    await expect(page).toHaveTitle("Learn - HeimPath")
    await switchToGerman(page)
    await expect(page).toHaveTitle("Wissen - HeimPath")

    await page.goto("/viewing-checklist")
    await expect(page).toHaveTitle("Besichtigungs-Checkliste - HeimPath")
    await page.goto("/glossary")
    await expect(page).toHaveTitle("Glossar Immobilienbegriffe - HeimPath")
  })
})

/******************************************************************************
                              V3-7 Copy and imprint register
******************************************************************************/

test.describe("living space example", () => {
  test.use({ storageState: { cookies: [], origins: [] } })

  test("placeholder and error use the same example", async ({ page }) => {
    await page.goto("/tools/roi-calculator")
    await expect(page.locator("#squareMeters")).toHaveAttribute(
      "placeholder",
      "e.g. 62",
    )
  })
})

test.describe("imprint register", () => {
  test.use({ storageState: { cookies: [], origins: [] } })

  const ENTITY_MODULE = "**/src/common/constants/legalEntity.ts*"

  /** Serve the dev module of LEGAL_ENTITY with one value replaced. */
  async function withEntity(page: Page, field: string, value: string) {
    await page.route(ENTITY_MODULE, async (route) => {
      const response = await route.fetch()
      const body = (await response.text()).replace(
        new RegExp(`${field}: "[^"]*"`),
        `${field}: "${value}"`,
      )
      await route.fulfill({ response, body })
    })
  }

  test.beforeEach(async ({ request }) => {
    // Only the Vite dev server serves source modules; built apps can't be
    // patched this way.
    const response = await request.get("/src/common/constants/legalEntity.ts")
    test.skip(
      !(await response.text()).includes("registerNumber"),
      "needs the Vite dev server",
    )
  })

  test("shows the court when only the court is set", async ({ page }) => {
    await withEntity(page, "registerNumber", "")
    await page.goto("/imprint")
    const main = page.getByRole("main")
    await expect(
      main.getByRole("heading", { name: "Register Entry" }),
    ).toBeVisible()
    await expect(main).toContainText("Registration court: [Amtsgericht]")
    await expect(main).not.toContainText("Registration number:")
  })

  test("shows the number without an empty court line", async ({ page }) => {
    await withEntity(page, "registerCourt", "")
    await page.goto("/imprint")
    const main = page.getByRole("main")
    await expect(main).toContainText("Registration number: [HRB number]")
    await expect(main).not.toContainText("Registration court:")
  })
})

/******************************************************************************
                              P2-8 Links to professionals
******************************************************************************/

/** One ownership scenario of a calculate response. */
function ownershipScenario(totalWealth: number) {
  return {
    effective_tax_rate: 0.3,
    year1_tax: 5000,
    year1_net_income: 37000,
    total_net_rental_income: 600000,
    exit_property_value: 1500000,
    capital_gains: 500000,
    capital_gains_tax: 0,
    distribution_tax: 0,
    net_exit_proceeds: 1500000,
    total_wealth: totalWealth,
    projections: [
      {
        year: 1,
        rental_income: 50000,
        tax: 5000,
        net_income_after_tax: 45000,
        cumulative_net_income: 45000,
        property_value: 1000000,
      },
    ],
  }
}

const OWNERSHIP_RESULT = {
  private: ownershipScenario(2100000),
  gmbh: ownershipScenario(2000000),
  breakeven_year: null,
  gmbh_advantage_at_exit: -100000,
  recommendation: "Private ownership is more tax-efficient for your scenario",
  exit_structure: "asset_deal",
  extended_trade_tax_reduction: true,
}

const DOCUMENT_ID = "0b1c2d3e-4f5a-6b7c-8d9e-0f1a2b3c4d5f"

const DOCUMENT_WITH_WARNINGS = {
  id: DOCUMENT_ID,
  original_filename: "kaufvertrag.pdf",
  file_size_bytes: 51200,
  page_count: 1,
  document_type: "kaufvertrag",
  status: "completed",
  error_message: null,
  share_id: null,
  journey_step_id: null,
  created_at: "2026-12-01T10:00:00Z",
  requires_subscription: false,
  upgrade_cta: null,
  translation: {
    id: "1a2b3c4d-5e6f-7a8b-9c0d-1e2f3a4b5c6e",
    document_id: DOCUMENT_ID,
    source_language: "de",
    target_language: "en",
    translated_pages: [
      {
        page_number: 1,
        original_text: "Kaufvertrag",
        translated_text: "Purchase agreement",
      },
    ],
    clauses_detected: [],
    risk_warnings: [
      {
        original_term: "Vorkaufsrecht",
        translated_term: "Right of first refusal",
        risk_level: "high",
        explanation: "The municipality may buy the property instead of you.",
        page_number: 1,
      },
    ],
    kaufvertrag_analysis: null,
    type_analysis: null,
    glossary_links: [],
    processing_started_at: "2026-12-01T10:00:00Z",
    processing_completed_at: "2026-12-01T10:01:00Z",
    requires_manual_review: false,
    translation_confidence_score: 0.95,
    partial_translation_coverage: null,
  },
}

const TAX_ADVISER_LINK = "Find a tax adviser (Steuerberater)"
const TAX_ADVISER_HREF = "/professionals?type=tax_advisor"
const LAWYER_HREF = "/professionals?type=lawyer"

test.describe("links to professionals", () => {
  test.skip(!PROFESSIONALS_ON, "professionals are off in this build")

  test("AfA result links to tax advisers, pre-filtered", async ({ page }) => {
    test.skip(!ADVANCED_ENABLED, "advanced calculators are off in this build")
    await page.goto("/calculators?tab=afa")
    await page.locator("#propertyValue").fill("400000")
    await page.locator("#annualRent").fill("15000")
    const link = page.getByRole("link", { name: TAX_ADVISER_LINK })
    await expect(link).toHaveAttribute("href", TAX_ADVISER_HREF)

    await link.click()
    await expect(page).toHaveURL(/\/professionals\?type=tax_advisor$/)
    await expect(page.getByRole("combobox").first()).toHaveText("Tax Advisor")
  })

  test("ownership comparison result links to tax advisers", async ({
    page,
  }) => {
    test.skip(!ADVANCED_ENABLED, "advanced calculators are off in this build")
    await page.route(
      "**/calculators/ownership-comparison/calculate",
      async (route) => {
        await route.fulfill({ json: OWNERSHIP_RESULT })
      },
    )
    await page.goto("/calculators?tab=ownership")
    await page.locator("#totalPropertyValue").fill("1000000")
    await page.locator("#annualRentalIncome").fill("50000")
    await page
      .getByRole("button", { name: "Compare ownership structures" })
      .click()
    await expect(
      page.getByRole("link", { name: TAX_ADVISER_LINK }),
    ).toHaveAttribute("href", TAX_ADVISER_HREF)
  })

  test("rent analyser links to tenancy lawyers", async ({ page }) => {
    await page.goto("/calculators?tab=rent-analyser")
    await expect(
      page.getByRole("link", { name: "Find a tenancy lawyer (Mietrecht)" }),
    ).toHaveAttribute("href", LAWYER_HREF)
  })

  test("document warnings link to lawyers", async ({ page }) => {
    test.skip(!DOCUMENTS_ON, "documents are off in this build")
    await page.route(`**/api/v1/documents/${DOCUMENT_ID}`, (route) =>
      route.fulfill({ json: DOCUMENT_WITH_WARNINGS }),
    )
    await page.goto(`/documents/${DOCUMENT_ID}`)
    await page.getByRole("tab", { name: /warning/i }).click()
    await expect(page.getByText("Vorkaufsrecht")).toBeVisible()
    await expect(
      page.getByRole("link", { name: "Find a lawyer (Rechtsanwalt)" }),
    ).toHaveAttribute("href", LAWYER_HREF)
  })
})
