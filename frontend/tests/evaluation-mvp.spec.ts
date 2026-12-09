/**
 * Property Evaluation (MVP core loop) E2E Test
 *
 * Covers the evaluation-first flow: import a listing from pasted text, see
 * the form filled, red flags and the exposé request email.
 *
 * The listing import endpoint is mocked at the network layer — a live Claude
 * call in a required CI gate is slow, costly and flaky. Backend extraction
 * has its own tests (test_listing_import_service.py). Calculation and red
 * flags run against the real backend.
 */

import { expect, test } from "@playwright/test"
import { createUser } from "./utils/privateApi.ts"
import { randomEmail, randomPassword } from "./utils/random"
import { logInUser } from "./utils/user"

const LISTING_TEXT =
  "2-Zimmer-Wohnung, Sonnenallee 100, 12045 Berlin. Kaufpreis 299.000 €, " +
  "Wohnfläche 62 m², Hausgeld 270 € monatlich, davon nicht umlagefähig 90 €."

const EXTRACTION = {
  address: "Sonnenallee 100, 12045 Berlin",
  state_code: "BE",
  living_space_sqm: 62,
  purchase_price_eur: 299000,
  hausgeld_monthly_eur: 270,
  hausgeld_non_allocable_eur: 90,
  broker_fee_percent: 3.57,
  energy_class: "F",
  listing_id: "151234567",
  agent_name: "Frau Müller",
  notes: ["Built in 1910 — ask about recent renovations."],
}

test.describe("property evaluation core loop", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/evaluate")
    await page.evaluate(() => localStorage.clear())
    await page.reload()
  })

  test("import a listing, see red flags and the exposé email", async ({
    page,
  }) => {
    await page.route("**/property-evaluations/import/text", (route) =>
      route.fulfill({ status: 200, json: EXTRACTION }),
    )

    await page.getByTestId("import-listing-button").click()
    await page
      .getByRole("textbox", { name: "Listing text", exact: true })
      .fill(LISTING_TEXT)
    await page.getByTestId("import-listing-submit").click()

    await expect(page.getByTestId("import-summary")).toContainText("price")
    await expect(page.locator("#purchasePrice")).toHaveValue("299.000")
    await expect(page.locator("#squareMeters")).toHaveValue("62")
    await expect(page.locator("#stateCode")).toContainText("Berlin")
    await expect(page.locator("#hausgeldNonAllocable")).toHaveValue("90")

    // Real backend calculation: default rent assumption yields flags
    const flags = page.getByTestId("red-flags-card")
    await expect(flags).toBeVisible()

    const email = page.getByTestId("expose-email-de")
    await expect(email).toContainText("Objekt-ID 151234567")
    await expect(email).toContainText("Guten Tag Frau Müller")
    await expect(email).toContainText("Energieausweis")
  })

  test("import error keeps the dialog open with a message", async ({
    page,
  }) => {
    await page.route("**/property-evaluations/import/text", (route) =>
      route.fulfill({
        status: 503,
        json: {
          detail:
            "Automatic import isn't available right now. You can still fill in the form by hand.",
        },
      }),
    )

    await page.getByTestId("import-listing-button").click()
    await page
      .getByRole("textbox", { name: "Listing text", exact: true })
      .fill(LISTING_TEXT)
    await page.getByTestId("import-listing-submit").click()

    await expect(page.getByRole("alert")).toContainText(
      "isn't available right now",
    )
  })

  test("manual entry shows the split 11-year totals", async ({ page }) => {
    await page.locator("#squareMeters").fill("62")
    await page.locator("#purchasePrice").fill("299000")
    await page.locator("#rentPerSqm").fill("13.5")

    const results = page.locator("#evaluation-results")
    await expect(results).toContainText("Cashflow after tax (all years)")
    await expect(results).toContainText("Assumed sale in year")
  })
})

test.describe("Buyer Pass paywall (#312)", () => {
  test.use({ storageState: { cookies: [], origins: [] } })

  test("a user without a pass sees the paywall instead of the evaluator", async ({
    page,
  }) => {
    const email = randomEmail()
    const password = randomPassword()
    await createUser({ email, password })
    await logInUser(page, email, password)

    await page.goto("/evaluate")
    const paywall = page.getByTestId("buyer-pass-paywall")
    await expect(paywall).toBeVisible()
    await expect(paywall).toContainText("€89")
    await expect(paywall).toContainText("No subscription")
    await expect(page.locator("#purchasePrice")).toHaveCount(0)
    await expect(page.getByTestId("import-listing-button")).toHaveCount(0)
  })
})
