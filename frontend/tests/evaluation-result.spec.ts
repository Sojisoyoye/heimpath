/**
 * Evaluation result E2E Test (in-app UX redesign PR 6)
 *
 * The two-step flow (inputs, then the result), one primary button per step,
 * the verdict sentence on the real backend numbers, the multi-year
 * disclosure, the mobile result bar and opening a saved evaluation from
 * "Your properties" (/evaluate?evaluation=<id>). Runs as the superuser, who
 * has paid access.
 */

import { expect, type Page, test } from "@playwright/test"

import { createLapsedUserWithEvaluation } from "./utils/privateApi.ts"
import { randomEmail, randomPassword } from "./utils/random"
import { logInUser } from "./utils/user"

// Routes that re-fetch the real response can still be running when a test
// ends; drop them first so the closing page doesn't fail the test.
test.afterEach(async ({ page }) => {
  await page.unrouteAll({ behavior: "ignoreErrors" })
})

// Direct API calls below are authenticated by the session cookie, so they
// need the same CSRF header the app's API client sends.
test.use({ extraHTTPHeaders: { "X-Requested-With": "XMLHttpRequest" } })

/** The Leipzig-Gohlis example from the approved mockup (−€89 after tax). */
async function fillGohlis(page: Page, { owner = false } = {}) {
  await page.locator("#address").fill("Leipzig-Gohlis")
  await page.locator("#squareMeters").fill("62")
  await page.locator("#purchasePrice").fill("189000")
  // Owner-occupiers have no rent section.
  if (!owner) {
    await page.locator("#rentPerSqm").fill("9.4")
    await page.locator("#parkingRent").fill("50")
  }
  // The form starts in Berlin (6%); keep the 5% of GOHLIS_INPUTS so both
  // paths give the same result.
  await page.locator("button[aria-controls='transaction-fees']").click()
  await page.locator("#transferTax").fill("5")
  await page.locator("#hausgeldAllocable").fill("160")
  await page.locator("#hausgeldNonAllocable").fill("75")
  await page.locator("#loanPercent").fill("80")
  await page.locator("#interestRate").fill("3.6")
  await page.locator("#repaymentRate").fill("2")
}

const GOHLIS_INPUTS = {
  name: "Gohlis deep link",
  inputs: {
    property_info: {
      address: "Leipzig-Gohlis",
      square_meters: 62,
      purchase_price: 189000,
      broker_fee_percent: 3.57,
      notary_fee_percent: 1.5,
      land_registry_fee_percent: 0.5,
      transfer_tax_percent: 5,
    },
    rent: {
      rent_per_sqm: 9.4,
      parking_rent: 50,
      depreciation_rate_percent: 2,
      building_share_percent: 70,
      marginal_tax_rate_percent: 42,
      analysis_years: 11,
    },
    operating_costs: {
      hausgeld_allocable: 160,
      property_tax_monthly: 0,
      hausgeld_non_allocable: 75,
      reserves_portion: 0,
    },
    financing: {
      loan_percent: 80,
      interest_rate_percent: 3.6,
      repayment_rate_percent: 2,
      include_acquisition_costs: false,
    },
  },
}

/** Visible elements marked as the screen's primary action. */
function visiblePrimaryCtas(page: Page) {
  return page.locator("[data-primary-cta]:visible")
}

test.describe("evaluate: two steps", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/evaluate")
    await page.evaluate(() => localStorage.clear())
    await page.reload()
  })

  test("after the result, the next check starts with an empty form", async ({
    page,
  }) => {
    await fillGohlis(page)
    await page.getByRole("button", { name: "See the result" }).click()
    await expect(page.getByTestId("evaluation-verdict")).toBeVisible({
      timeout: 15000,
    })
    expect(
      await page.evaluate(() =>
        localStorage.getItem("property-evaluation-standalone"),
      ),
    ).toBeNull()

    await page.goto("/evaluate")
    await expect(page.locator("#purchasePrice")).toHaveValue("")
  })

  test("one primary per step, the verdict, and editing keeps the values", async ({
    page,
  }) => {
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "Check an apartment",
    )
    await expect(visiblePrimaryCtas(page)).toHaveCount(1)
    await expect(visiblePrimaryCtas(page)).toHaveText("See the result")

    // Without price and living space the step explains what's missing.
    await page.getByRole("button", { name: "See the result" }).click()
    await expect(page.getByTestId("evaluation-inputs-error")).toBeVisible()

    await fillGohlis(page)
    await page.getByRole("button", { name: "See the result" }).click()

    const verdict = page.getByTestId("evaluation-verdict")
    await expect(verdict).toHaveText("This apartment costs you €89 a month.", {
      timeout: 15000,
    })
    await expect(verdict).toHaveAttribute("data-tone", "loss")
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1)
    await expect(page.getByTestId("evaluation-meta")).toHaveText(
      "Leipzig-Gohlis · 62 m² · €189,000 · to rent out",
    )

    // One primary: Save. "Change the numbers" is outline.
    await expect(visiblePrimaryCtas(page)).toHaveCount(1)
    await expect(visiblePrimaryCtas(page)).toHaveText("Save this property")

    const numbers = page.getByTestId("evaluation-key-numbers")
    await expect(numbers).toContainText("€57,777")
    await expect(numbers).toContainText("−€89")
    await expect(numbers).toContainText("−€148 before tax")
    await expect(numbers).toContainText("3.7%")
    await expect(numbers).toContainText("27.0×")

    const breakdown = page.getByTestId("evaluation-breakdown")
    await expect(breakdown).toContainText("How the €89 adds up")
    await expect(breakdown).toContainText("−€89.17")
    await expect(page.getByTestId("legal-disclaimer")).toHaveAttribute(
      "data-variant",
      "tax",
    )

    await page.getByRole("button", { name: "Change the numbers" }).click()
    await expect(page.locator("#purchasePrice")).toHaveValue("189,000")
    await expect(page.locator("#rentPerSqm")).toHaveValue("9.4")
  })

  test("the multi-year view is behind a disclosure", async ({ page }) => {
    await fillGohlis(page)
    await page.getByRole("button", { name: "See the result" }).click()

    const disclosure = page.getByTestId("multi-year-disclosure")
    await expect(disclosure).toBeVisible({ timeout: 15000 })
    await expect(disclosure).not.toHaveAttribute("open")
    await expect(disclosure.getByText("Left after selling")).toBeHidden()

    await disclosure.getByText("Over 11 years").click()
    await expect(disclosure).toHaveAttribute("open")
    await expect(
      disclosure.getByText("Left after selling in year 11"),
    ).toBeVisible()
    await disclosure
      .getByRole("button", { name: "Show the year-by-year table" })
      .click()
    await expect(page.getByTestId("annual-cashflow-table")).toBeVisible()

    await disclosure.getByText("Over 11 years").click()
    await expect(disclosure).not.toHaveAttribute("open")
  })
})

test.describe("evaluate: mobile result bar", () => {
  test.use({ viewport: { width: 393, height: 852 } })

  test("the sticky bar never covers the end of the result", async ({
    page,
  }) => {
    await page.goto("/evaluate")
    await page.evaluate(() => localStorage.clear())
    await page.reload()
    await fillGohlis(page)
    await page.getByRole("button", { name: "See the result" }).click()

    const bar = page.getByTestId("mobile-result-bar")
    await expect(bar).toBeVisible({ timeout: 15000 })
    await expect(bar).toContainText("−€89/mo")
    // The save button moved into the bar: still one visible primary.
    await expect(visiblePrimaryCtas(page)).toHaveCount(1)
    await expect(
      bar.getByRole("button", { name: "Save this property" }),
    ).toBeVisible()

    // The spacer after the disclaimer reserves the bar's height plus the
    // app's mobile tab bar under it.
    const barBox = await bar.boundingBox()
    const tabBarBox = await page.getByTestId("bottom-tab-bar").boundingBox()
    const spacerBox = await page.getByTestId("sticky-bar-spacer").boundingBox()
    expect(barBox).toBeTruthy()
    expect(tabBarBox).toBeTruthy()
    const covered = (barBox?.height ?? 0) + (tabBarBox?.height ?? 0)
    expect(Math.round(spacerBox?.height ?? 0)).toBe(Math.round(covered))

    // Scrolled to the end of the result (the spacer fully in view), the
    // disclaimer ends above where the bar sits: nothing is left under it.
    const layout = await page.evaluate(() => {
      const spacer = document.querySelector(
        "[data-testid='sticky-bar-spacer']",
      ) as HTMLElement
      const spacerBottom =
        spacer.getBoundingClientRect().bottom + window.scrollY
      window.scrollTo(0, Math.ceil(spacerBottom - window.innerHeight))
      const disclaimer = document
        .querySelector("[data-testid='evaluation-result']")
        ?.querySelector("[data-testid='legal-disclaimer']") as HTMLElement
      return {
        disclaimerBottom: disclaimer.getBoundingClientRect().bottom,
        viewport: window.innerHeight,
      }
    })
    expect(layout.disclaimerBottom).toBeLessThanOrEqual(
      layout.viewport - covered + 0.5,
    )

    // At the very end of the page the bar steps aside for the footer.
    await page.evaluate(() =>
      window.scrollTo(0, document.documentElement.scrollHeight),
    )
    await expect(bar).toHaveAttribute("data-at-end", "true")
    await expect(bar).toBeHidden()
  })

  test("the sticky bar sits above the app's mobile tab bar", async ({
    page,
  }) => {
    await page.goto("/evaluate")
    await page.evaluate(() => localStorage.clear())
    await page.reload()
    await fillGohlis(page)
    await page.getByRole("button", { name: "See the result" }).click()

    const bar = page.getByTestId("mobile-result-bar")
    await expect(bar).toBeVisible({ timeout: 15000 })
    const tabBarBox = await page.getByTestId("bottom-tab-bar").boundingBox()
    const barBox = await bar.boundingBox()
    const spacerBox = await page.getByTestId("sticky-bar-spacer").boundingBox()
    expect(barBox).toBeTruthy()
    expect(tabBarBox).toBeTruthy()
    const tabBarHeight = tabBarBox?.height ?? 0
    // The result bar ends where the tab bar starts.
    expect(Math.round((barBox?.y ?? 0) + (barBox?.height ?? 0))).toBe(
      Math.round(tabBarBox?.y ?? -1),
    )
    expect(Math.round(spacerBox?.height ?? 0)).toBe(
      Math.round((barBox?.height ?? 0) + tabBarHeight),
    )
    // Focused fields scrolled into view stay clear of both bars.
    const padding = await page.evaluate(
      () => getComputedStyle(document.documentElement).scrollPaddingBottom,
    )
    expect(Math.round(Number.parseFloat(padding))).toBe(
      Math.round((barBox?.height ?? 0) + tabBarHeight),
    )
  })
})

test.describe("evaluate: a saved evaluation from your properties", () => {
  test("opens on the result with a breadcrumb", async ({ page }) => {
    const saved = await page.request.post(
      "/api/v1/calculators/property-evaluations",
      { data: GOHLIS_INPUTS },
    )
    expect(saved.status()).toBe(201)
    const { id } = (await saved.json()) as { id: string }

    try {
      // A standalone draft from earlier.
      await page.goto("/evaluate")
      await page.locator("#purchasePrice").fill("250000")
      await expect
        .poll(() =>
          page.evaluate(() =>
            localStorage.getItem("property-evaluation-standalone"),
          ),
        )
        .toContain("250000")
      const draft = await page.evaluate(() =>
        localStorage.getItem("property-evaluation-standalone"),
      )

      await page.goto(`/evaluate?evaluation=${id}`)
      const crumb = page.getByRole("navigation", { name: "Breadcrumb" })
      await expect(crumb).toContainText("Your properties")
      await expect(page.getByTestId("evaluation-breadcrumb-name")).toHaveText(
        GOHLIS_INPUTS.name,
      )
      await expect(
        crumb.getByRole("link", { name: "Your properties" }),
      ).toHaveAttribute("href", "/dashboard")
      await expect(page.getByTestId("evaluation-verdict")).toHaveText(
        "This apartment costs you €89 a month.",
        { timeout: 15000 },
      )
      // Already saved: the save button says so.
      await expect(page.getByTestId("save-evaluation")).toHaveText("Saved")
      // Opening it doesn't replace the standalone draft.
      expect(
        await page.evaluate(() =>
          localStorage.getItem("property-evaluation-standalone"),
        ),
      ).toBe(draft)

      await page.getByRole("button", { name: "Change the numbers" }).click()
      await expect(page.locator("#purchasePrice")).toHaveValue("189,000")

      // Once the numbers change they're no longer the saved property's.
      await page.locator("#purchasePrice").fill("199000")
      await page.getByRole("button", { name: "See the result" }).click()
      await expect(page.getByTestId("evaluation-verdict")).toBeVisible({
        timeout: 15000,
      })
      await expect(
        page.getByRole("navigation", { name: "Breadcrumb" }),
      ).toHaveCount(0)
      await expect(page.getByTestId("save-evaluation")).toHaveText(
        "Save this property",
      )
    } finally {
      await page.request.delete(
        `/api/v1/calculators/property-evaluations/${id}`,
      )
    }
  })

  test("a server error offers a retry, not 'deleted'", async ({ page }) => {
    const id = "00000000-0000-4000-8000-000000000001"
    let calls = 0
    await page.route(`**/property-evaluations/${id}`, async (route) => {
      calls += 1
      await route.fulfill({ status: 500, json: { detail: "boom" } })
    })
    await page.goto(`/evaluate?evaluation=${id}`)
    const error = page.getByTestId("saved-evaluation-error")
    await expect(error).toContainText("Something went wrong while loading it")
    await expect(error).not.toContainText("deleted")
    const before = calls
    await error.getByRole("button", { name: "Try again" }).click()
    await expect.poll(() => calls).toBeGreaterThan(before)
  })

  test("an unknown id shows a short message and a way on", async ({ page }) => {
    await page.goto("/evaluate?evaluation=00000000-0000-4000-8000-000000000000")
    const error = page.getByTestId("saved-evaluation-error")
    await expect(error).toContainText("We can't open this property")
    await error.getByRole("link", { name: "Check a new apartment" }).click()
    await expect(page).toHaveURL(/\/evaluate$/)
    await expect(
      page.getByRole("heading", { name: "Check an apartment" }),
    ).toBeVisible()
  })
})

test.describe("evaluate: things to ask", () => {
  test("severity tags: High risk in red, Check and Ask neutral", async ({
    page,
  }) => {
    // Answer the calculation with one flag of each severity, on top of the
    // real backend numbers for the same inputs.
    await page.route("**/property-evaluations/calculate", async (route) => {
      const response = await route.fetch()
      const json = await response.json()
      json.red_flags = [
        {
          code: "a",
          severity: "high",
          title: "Serious",
          detail: "d",
          ask: "q",
        },
        {
          code: "b",
          severity: "warning",
          title: "To check",
          detail: "d",
          ask: "q",
        },
        { code: "c", severity: "info", title: "To ask", detail: "d", ask: "q" },
      ]
      await route.fulfill({ response, json })
    })
    await page.goto("/evaluate")
    await page.evaluate(() => localStorage.clear())
    await page.reload()
    await fillGohlis(page)
    await page.getByRole("button", { name: "See the result" }).click()

    const card = page.getByTestId("red-flags-card")
    await expect(card.getByRole("heading")).toHaveText(
      "3 things to ask before you make an offer",
      { timeout: 15000 },
    )
    const high = page.getByTestId("red-flag-a").getByTestId("severity-tag")
    const check = page.getByTestId("red-flag-b").getByTestId("severity-tag")
    const ask = page.getByTestId("red-flag-c").getByTestId("severity-tag")
    await expect(high).toHaveText("High risk")
    await expect(check).toHaveText("Check")
    await expect(ask).toHaveText("Ask")

    // Only "High risk" is in the muted red (destructive) colour.
    const color = (el: typeof high) =>
      el.evaluate((node) => getComputedStyle(node).color)
    const ink = await color(check)
    expect(await color(high)).not.toBe(ink)
    expect(await color(ask)).toBe(ink)
  })
})

test.describe("evaluate: when the calculation fails", () => {
  test("shows an error with Try again and Change the numbers", async ({
    page,
  }) => {
    let fail = true
    await page.route("**/property-evaluations/calculate", async (route) => {
      if (fail) {
        await route.fulfill({ status: 500, json: { detail: "boom" } })
        return
      }
      await route.fallback()
    })
    await page.goto("/evaluate")
    await page.evaluate(() => localStorage.clear())
    await page.reload()
    await fillGohlis(page)
    await page.getByRole("button", { name: "See the result" }).click()

    const error = page.getByTestId("evaluation-calc-error")
    await expect(error).toContainText("We couldn't work out the result", {
      timeout: 15000,
    })
    await expect(visiblePrimaryCtas(page)).toHaveText("Try again")

    // Change the numbers goes back with the values kept.
    await error.getByRole("button", { name: "Change the numbers" }).click()
    await expect(page.locator("#purchasePrice")).toHaveValue("189,000")
    await page.getByRole("button", { name: "See the result" }).click()
    await expect(error).toBeVisible({ timeout: 15000 })

    // Try again recalculates and shows the result.
    fail = false
    await error.getByRole("button", { name: "Try again" }).click()
    await expect(page.getByTestId("evaluation-verdict")).toHaveText(
      "This apartment costs you €89 a month.",
      { timeout: 15000 },
    )
  })
})

test.describe("evaluate: focus follows the step", () => {
  test("the verdict, then the inputs heading, get focus", async ({ page }) => {
    await page.goto("/evaluate")
    await page.evaluate(() => localStorage.clear())
    await page.reload()
    await fillGohlis(page)
    await page.getByRole("button", { name: "See the result" }).click()

    const verdict = page.getByTestId("evaluation-verdict")
    await expect(verdict).toBeVisible({ timeout: 15000 })
    await expect(verdict).toBeFocused()

    await page.getByRole("button", { name: "Change the numbers" }).click()
    await expect(
      page.getByRole("heading", { level: 1, name: "Check an apartment" }),
    ).toBeFocused()
  })
})

test.describe("evaluate: owner-occupier", () => {
  test("the result says what owning costs, in ink, with a cost ledger", async ({
    page,
  }) => {
    const created = await page.request.post("/api/v1/journeys/", {
      data: {
        title: "Flat to live in",
        questionnaire: { property_use: "live_in", budget_euros: 250000 },
      },
    })
    expect(created.ok()).toBeTruthy()
    const { id } = (await created.json()) as { id: string }

    await page.goto(`/journeys/${id}/property-evaluation`)
    await fillGohlis(page, { owner: true })
    await page.getByRole("button", { name: "See the result" }).click()

    const verdict = page.getByTestId("evaluation-verdict")
    await expect(verdict).toHaveText(
      /^Owning this apartment costs €941 a month\.$/,
      {
        timeout: 15000,
      },
    )
    await expect(verdict).toHaveAttribute("data-tone", "neutral")
    await expect(page.getByTestId("evaluation-meta")).toContainText(
      "to live in",
    )
    const numbers = page.getByTestId("evaluation-key-numbers")
    await expect(numbers).toContainText("Per month")
    await expect(numbers).toContainText("€941")
    await expect(numbers).toContainText("€252 of it repayment")
    const ledger = page.getByTestId("evaluation-breakdown")
    await expect(ledger.getByRole("heading")).toHaveText("How the €941 adds up")
    await expect(ledger).not.toContainText("Warm rent")
    await expect(ledger).toContainText("−€940.60")
    // No multi-year view for owner-occupiers.
    await expect(page.getByTestId("multi-year-disclosure")).toHaveCount(0)
  })
})

test.describe("evaluate: a lapsed pass holder", () => {
  test.use({ storageState: { cookies: [], origins: [] } })

  test("opens a saved property on the free result", async ({ page }) => {
    const email = randomEmail()
    const password = randomPassword()
    const { evaluationId } = await createLapsedUserWithEvaluation({
      email,
      password,
      evaluation: GOHLIS_INPUTS,
    })
    await logInUser(page, email, password)

    await page.goto(`/evaluate?evaluation=${evaluationId}`)
    await expect(page.getByTestId("evaluation-breadcrumb-name")).toHaveText(
      GOHLIS_INPUTS.name,
    )
    await expect(page.getByTestId("evaluation-verdict")).toHaveText(
      "This apartment costs you €89 a month.",
      { timeout: 15000 },
    )
    // The free part, gated as before: one unlock section, no breakdown.
    await expect(page.getByTestId("evaluation-result")).toHaveAttribute(
      "data-report",
      "free",
    )
    await expect(page.getByTestId("pass-unlock-panel")).toBeVisible()
    await expect(page.getByTestId("evaluation-breakdown")).toHaveCount(0)
    await expect(visiblePrimaryCtas(page)).toHaveText(/^Unlock the full report/)
    // It's still their saved property.
    await expect(page.getByTestId("save-evaluation")).toHaveText("Saved")
  })
})
