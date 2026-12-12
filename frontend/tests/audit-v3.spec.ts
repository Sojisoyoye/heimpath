/**
 * Fixes from the v3 verification audit (P1-5, P1-18, V3-1, V3-3).
 */
import { expect, test } from "@playwright/test"

test.describe("P1-5: mortgage calculator blank submit", () => {
  test.use({ storageState: { cookies: [], origins: [] } })

  test("announces the missing price next to the field and the button", async ({
    page,
  }) => {
    await page.goto("/tools/mortgage-calculator")
    const price = page.locator("#propertyPrice")
    await expect(page.locator('label[for="propertyPrice"]')).toContainText("*")
    await price.fill("")
    await page.getByRole("button", { name: "Show my monthly payment" }).click()

    await expect(price).toHaveAttribute("aria-invalid", "true")
    await expect(price).toBeFocused()
    const fieldError = page.locator("#propertyPrice-error")
    await expect(fieldError).toHaveText(/Enter the property price/)
    await expect(price).toHaveAttribute(
      "aria-describedby",
      "propertyPrice-error",
    )
    await expect(page.getByTestId("mortgage-form-error")).toHaveAttribute(
      "role",
      "alert",
    )
  })
})

test.describe("V3-3: head tags render once after the app loads", () => {
  test.use({ storageState: { cookies: [], origins: [] } })

  const SELECTORS = [
    "title",
    'meta[name="description"]',
    'meta[property="og:title"]',
    'meta[property="og:description"]',
    'meta[property="og:image"]',
    'meta[name="twitter:card"]',
    'meta[name="twitter:title"]',
  ]

  for (const path of ["/", "/pricing", "/tools/roi-calculator", "/login"]) {
    test(`no duplicates on ${path}`, async ({ page }) => {
      await page.goto(path)
      await page.waitForLoadState("networkidle")
      for (const selector of SELECTORS) {
        await expect(
          page.locator(`head ${selector}`),
          `${selector} on ${path}`,
        ).toHaveCount(1)
      }
      expect(
        await page.locator('head link[rel="canonical"]').count(),
      ).toBeLessThanOrEqual(1)
    })
  }

  test("client navigation keeps one title and swaps it", async ({ page }) => {
    await page.goto("/")
    await page.waitForLoadState("networkidle")
    await page.goto("/pricing")
    await expect(page.locator("head title")).toHaveCount(1)
    await expect(page).toHaveTitle(/Pricing/)
  })
})

test.describe("390px mobile layout", () => {
  test.use({ viewport: { width: 390, height: 844 } })

  test("P1-18: the profile Edit button is not behind the tab bar on load", async ({
    page,
  }) => {
    await page.goto("/settings")
    const edit = page.getByRole("button", { name: "Edit", exact: true })
    await expect(edit).toBeVisible()
    const uncovered = await edit.evaluate((el) => {
      const r = el.getBoundingClientRect()
      const hit = document.elementFromPoint(
        r.left + r.width / 2,
        r.top + r.height / 2,
      )
      return hit === el || el.contains(hit)
    })
    expect(uncovered).toBe(true)
  })

  test("V3-1: ownership cards stay inside the viewport", async ({ page }) => {
    test.skip(
      process.env.VITE_FEATURE_ADVANCED_CALCULATORS_ENABLED !== "true",
      "advanced calculators are disabled",
    )
    await page.goto("/calculators?tab=ownership")
    await page.locator("#totalPropertyValue").fill("1000000")
    await page.locator("#annualRentalIncome").fill("50000")
    await page
      .getByRole("button", { name: "Compare ownership structures" })
      .click()
    await expect(page.getByText("Year-by-Year Projections")).toBeVisible()

    const overflowing = await page.evaluate(() =>
      [...document.querySelectorAll("main .bg-card")]
        .map((el) => el.getBoundingClientRect().right)
        .filter((right) => right > window.innerWidth + 0.5),
    )
    expect(overflowing).toEqual([])

    const reset = page.getByRole("button", { name: "Reset" })
    const box = await reset.boundingBox()
    const cardBox = await page.locator("main .bg-card").first().boundingBox()
    expect(box).not.toBeNull()
    expect(cardBox).not.toBeNull()
    expect(box!.x + box!.width).toBeLessThanOrEqual(
      cardBox!.x + cardBox!.width + 0.5,
    )
  })

  test("V4-UI-1: document detail tablist stays inside 390px viewport", async ({
    page,
  }) => {
    test.skip(
      process.env.VITE_FEATURE_DOCUMENTS_ENABLED !== "true",
      "documents feature is disabled",
    )
    const docId = "11111111-1111-4111-8111-111111111111"
    await page.route(`**/api/v1/documents/${docId}`, async (route) => {
      await route.fulfill({
        json: {
          id: docId,
          original_filename: "kaufvertrag.pdf",
          file_size_bytes: 51200,
          page_count: 2,
          document_type: "kaufvertrag",
          status: "completed",
          error_message: null,
          share_id: null,
          journey_step_id: null,
          created_at: "2026-12-01T10:00:00Z",
          expires_at: "2027-01-01T10:00:00Z",
          translation: {
            id: "22222222-2222-4222-8222-222222222222",
            document_id: docId,
            source_language: "de",
            target_language: "en",
            language: "en",
            translated_pages: [
              {
                page_number: 1,
                original_text: "§ 1 Kaufpreis",
                translated_text: "§ 1 Purchase price",
              },
            ],
            clauses_detected: [],
            risk_warnings: [],
            kaufvertrag_analysis: {
              summary: "Summary",
              analyzed_clauses: [],
              notary_checklist: [],
              overall_risk_assessment: "low",
              overall_risk_explanation: "Standard",
              is_ai_generated: true,
            },
            type_analysis: null,
            glossary_links: [],
            requires_manual_review: false,
            translation_confidence_score: 0.95,
          },
        },
      })
    })
    await page.goto(`/documents/${docId}`)
    const tablist = page.getByRole("tablist")
    await expect(tablist).toBeVisible()
    const box = await tablist.boundingBox()
    const clientWidth = await page.evaluate(
      () => document.documentElement.clientWidth,
    )
    expect(box).not.toBeNull()
    expect(box!.x + box!.width).toBeLessThanOrEqual(clientWidth + 0.5)
  })
})

test.describe("V3-2: structured data uses the active VAT wording", () => {
  test.use({ storageState: { cookies: [], origins: [] } })

  test("the pass offer matches VITE_VAT_MODE", async ({ request }) => {
    const html = await (await request.get("/")).text()
    const blocks = [
      ...html.matchAll(
        /<script type="application\/ld\+json">([\s\S]*?)<\/script>/g,
      ),
    ].map((m) => JSON.parse(m[1]))
    const app = blocks.find((b) => b["@type"] === "WebApplication")
    const offer = app.offers[0]
    const expected =
      process.env.VITE_VAT_MODE === "kleinunternehmer"
        ? "no VAT is charged under §19 UStG (small business)"
        : "incl. VAT"
    expect(offer.description).toContain(expected)
    expect(offer.description).not.toContain("where applicable")
  })
})

test.describe("number inputs follow the site language", () => {
  test.use({ storageState: { cookies: [], origins: [] } })

  test("English shows a thousands comma in the purchase price", async ({
    page,
  }) => {
    await page.goto("/tools/roi-calculator")
    const price = page.locator("#purchasePrice")
    await price.fill("220000")
    await expect(price).toHaveValue("220,000")
  })

  test("German shows a thousands dot in the purchase price", async ({
    page,
  }) => {
    test.skip(
      process.env.VITE_FEATURE_GERMAN_ENABLED !== "true",
      "German is disabled",
    )
    await page.addInitScript(() =>
      localStorage.setItem("heimpath.locale", "de"),
    )
    await page.goto("/tools/roi-calculator")
    const price = page.locator("#purchasePrice")
    await price.fill("220000")
    await expect(price).toHaveValue("220.000")
  })
})
