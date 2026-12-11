/**
 * HeimPath Pass E2E Test (task #312)
 *
 * - The public pricing page shows the single pass, no badge, with the full
 *   price wording.
 * - A signed-in user without a pass sees the paywall on journeys and the
 *   viewing checklist, and the pass on the settings Plan tab. /evaluate stays
 *   free (see evaluation-free-vs-pass.spec.ts).
 *
 * Stripe checkout itself is not exercised: CI has no Stripe keys, so the pass
 * show as "Available soon". The webhook flow has backend tests.
 */

import { expect, type Page, test } from "@playwright/test"

import { createLapsedUserWithData, createUser } from "./utils/privateApi.ts"
import { randomEmail, randomPassword } from "./utils/random"
import { logInUser } from "./utils/user"

/** The backend serves the launch price as price_eur_cents plus the offer. */
async function mockLaunchOffer(page: Page) {
  await page.route("**/api/v1/subscriptions/passes", async (route) => {
    const response = await route.fetch()
    const body = await response.json()
    body.data[0].price_eur_cents = 5900
    body.data[0].launch_offer = {
      active: true,
      price_eur_cents: 5900,
      regular_price_eur_cents: 8900,
      limit: 100,
      remaining: 37,
    }
    await route.fulfill({ response, json: body })
  })
}

test.describe("pricing page", () => {
  test.use({ storageState: { cookies: [], origins: [] } })

  test("shows the HeimPath Pass", async ({ page }) => {
    await page.goto("/pricing")
    const card = page.getByTestId("pass-card-buyer")
    await expect(card).toContainText("HeimPath Pass")
    await expect(card).toContainText("€89")
    await expect(card).toContainText("for 12 months")
    await expect(card).toContainText("incl. VAT")
    await expect(page.locator("[data-testid^='pass-card-']")).toHaveCount(1)
    await expect(page.getByText("Most chosen")).toHaveCount(0)
    await expect(page.getByText("no automatic renewal")).toBeVisible()
    await expect(page.getByText("Free, no account needed")).toBeVisible()
    await expect(
      page.getByText("€89 for 12 months, incl. VAT").first(),
    ).toBeVisible()
    await expect(page.getByText(/paid once|pay once/i)).toHaveCount(0)
    for (const q of [
      "Is this a subscription?",
      "What happens when my pass ends?",
      "I already have a monthly plan. What changes?",
      "Can I withdraw after buying?",
    ]) {
      await expect(page.getByText(q)).toBeVisible()
    }
  })

  test("launch offer shows the launch price without a reduction claim", async ({
    page,
  }) => {
    await mockLaunchOffer(page)
    await page.goto("/pricing")
    const card = page.getByTestId("pass-card-buyer")
    await expect(card).toContainText("€59")
    await expect(page.getByTestId("pass-launch-offer")).toHaveText(
      "Launch price for the first 100 buyers, then €89. 37 left.",
    )
    // €89 only as the later price: never struck through, never a saving.
    await expect(card.locator("s, del, .line-through")).toHaveCount(0)
    await expect(
      card.getByText(/discount|\bsale\b|you save|reduced|was €89/i),
    ).toHaveCount(0)
  })

  test("terms explain the pro-rata withdrawal and include the form", async ({
    page,
  }) => {
    await page.goto("/terms")
    const withdrawal = page.getByTestId("withdrawal-expiry")
    await expect(withdrawal).toContainText("pro-rata")
    await expect(withdrawal).toContainText("§356(4) BGB")
    await expect(withdrawal).not.toContainText("fully begun")
    // The example names the short offer, not the VAT clause mid-sentence.
    await expect(withdrawal).toContainText(/with the €\d+ pass for/)
    await expect(withdrawal).not.toContainText("UStG")
    await expect(page.getByTestId("withdrawal-form")).toContainText(
      "HeimPath Pass",
    )
  })
})

test.describe("pass paywall", () => {
  test.use({ storageState: { cookies: [], origins: [] } })

  test("user without a pass sees the paywall on journeys", async ({ page }) => {
    const email = randomEmail()
    const password = randomPassword()
    await createUser({ email, password })
    await logInUser(page, email, password)

    await page.goto("/evaluate")
    await expect(page.getByTestId("pass-paywall")).toHaveCount(0)
    await expect(page.locator("#purchasePrice")).toBeVisible()

    await page.goto("/settings?tab=plan")
    await expect(page.getByTestId("plan-status")).toContainText(
      "No active pass",
    )

    for (const path of ["/journeys", "/journeys/new", "/viewing-checklist"]) {
      await page.goto(path)
      await expect(page.getByTestId("pass-paywall")).toBeVisible()
    }
  })
})

test.describe("saved data without a pass", () => {
  test.use({ storageState: { cookies: [], origins: [] } })

  test("journeys and viewings stay readable and deletable", async ({
    page,
  }) => {
    const email = randomEmail()
    const password = randomPassword()
    const { journey } = await createLapsedUserWithData({ email, password })
    await logInUser(page, email, password)

    // Journeys: a read-only list with the unlock panel, no paywall.
    await page.goto("/journeys")
    await expect(page.getByTestId("journeys-read-only")).toBeVisible()
    await expect(page.getByTestId("pass-paywall")).toHaveCount(0)
    await expect(page.getByTestId("pass-unlock-panel")).toHaveCount(1)
    await expect(
      page.getByRole("link", { name: "Start a buying plan" }),
    ).toHaveCount(0)
    // One quiet row per plan, no primary button on the row.
    const row = page.getByTestId("journey-card")
    await expect(
      row.getByRole("link", { name: "Flat in Leipzig" }),
    ).toBeVisible()
    await expect(row).toContainText("Step 1 of 7")
    await expect(row.locator("[data-primary-cta]")).toHaveCount(0)

    // Detail: steps readable, nothing to tick, delete works.
    await page.goto(`/journeys/${journey.id}`)
    const detail = page.getByTestId("journey-read-only")
    await expect(detail).toContainText("Flat in Leipzig")
    await expect(detail).toContainText("Step 1")
    await expect(detail.getByRole("checkbox")).toHaveCount(0)
    await detail.getByRole("button", { name: "Plan options" }).click()
    await page.getByRole("menuitem", { name: "Delete plan" }).click()
    await page
      .getByRole("dialog")
      .getByRole("button", { name: /delete/i })
      .click()
    await expect(page).toHaveURL(/\/journeys$/)
    // The last journey is gone: back to the plain paywall.
    await expect(page.getByTestId("pass-paywall")).toBeVisible()

    // Viewings: read-only list and detail, delete works.
    await page.goto("/viewing-checklist")
    await expect(page.getByTestId("pass-unlock-panel")).toBeVisible()
    await expect(
      page.getByRole("button", { name: "Add a viewing" }),
    ).toHaveCount(0)
    await page.getByText("Karl-Liebknecht-Str. 1, Leipzig").click()
    await expect(page.getByRole("textbox").first()).toHaveAttribute(
      "readonly",
      "",
    )
    await page.getByRole("button", { name: "Back", exact: true }).click()
    await page.getByRole("button", { name: "Delete viewing" }).click()
    await expect(page.getByTestId("pass-paywall")).toBeVisible()
  })
})

test.describe("pass checkout button", () => {
  test.use({ storageState: { cookies: [], origins: [] } })

  test("needs the immediate-start consent and says it is a purchase", async ({
    page,
  }) => {
    // CI has no Stripe price: pretend the pass is on sale.
    await page.route("**/api/v1/subscriptions/passes", async (route) => {
      const response = await route.fetch()
      const body = await response.json()
      body.data[0].available = true
      await route.fulfill({ response, json: body })
    })
    const email = randomEmail()
    const password = randomPassword()
    await createUser({ email, password })
    await logInUser(page, email, password)

    await page.goto("/settings?tab=plan")
    const buy = page.getByTestId("buy-pass-buyer")
    await expect(buy).toHaveText("Buy now – €89 for 12 months")
    await expect(buy).toBeDisabled()
    const consent = page.getByTestId("pass-immediate-start-consent")
    await expect(consent).not.toBeChecked()
    await expect(
      page.getByText(
        "I want my HeimPath Pass to start immediately. If I withdraw within 14 days, I'll pay a pro-rata amount for the time used.",
      ),
    ).toBeVisible()
    await consent.click()
    await expect(buy).toBeEnabled()
  })

  test("checkout return says processing and cleans the URL", async ({
    page,
  }) => {
    const email = randomEmail()
    const password = randomPassword()
    await createUser({ email, password })
    await logInUser(page, email, password)

    await page.goto("/settings?checkout=success")
    const status = page.getByTestId("checkout-return-status")
    await expect(status).toContainText("Payment processing")
    await expect(page.getByText("Payment received")).toHaveCount(0)
    await expect(page).not.toHaveURL(/checkout=success/)
    // No webhook in this test: after ~20 s we promise an email instead.
    await expect(status).toContainText("We'll email you", { timeout: 30000 })
  })
})
