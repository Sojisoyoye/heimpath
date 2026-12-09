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

import { expect, test } from "@playwright/test"

import { createUser } from "./utils/privateApi.ts"
import { randomEmail, randomPassword } from "./utils/random"
import { logInUser } from "./utils/user"

test.describe("pricing page", () => {
  test.use({ storageState: { cookies: [], origins: [] } })

  test("shows the HeimPath Pass", async ({ page }) => {
    await page.goto("/pricing")
    const card = page.getByTestId("pass-card-buyer")
    await expect(card).toContainText("HeimPath Pass")
    await expect(card).toContainText("€89")
    await expect(card).toContainText("for 12 months")
    await expect(card).toContainText("incl. VAT where applicable")
    await expect(page.locator("[data-testid^='pass-card-']")).toHaveCount(1)
    await expect(page.getByText("Most chosen")).toHaveCount(0)
    await expect(page.getByText("no automatic renewal")).toBeVisible()
    await expect(page.getByText("Free, no account needed")).toBeVisible()
    await expect(
      page.getByText("€89 for 12 months, incl. VAT where applicable").first(),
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

  test("terms explain the pro-rata withdrawal and include the form", async ({
    page,
  }) => {
    await page.goto("/terms")
    const withdrawal = page.getByTestId("withdrawal-expiry")
    await expect(withdrawal).toContainText("pro-rata")
    await expect(withdrawal).toContainText("§356(4) BGB")
    await expect(withdrawal).not.toContainText("fully begun")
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
