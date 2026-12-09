/**
 * HeimPath Pass E2E Test (task #312)
 *
 * - The public pricing page shows the single one-time pass, no badge.
 * - A signed-in user without a pass sees the paywall instead of the
 *   evaluation form, and the pass on the settings Plan tab.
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

  test("shows the one-time HeimPath Pass", async ({ page }) => {
    await page.goto("/pricing")
    const card = page.getByTestId("pass-card-buyer")
    await expect(card).toContainText("HeimPath Pass")
    await expect(card).toContainText("€89")
    await expect(card).toContainText("one-time")
    await expect(card).toContainText("incl. VAT where applicable")
    await expect(page.locator("[data-testid^='pass-card-']")).toHaveCount(1)
    await expect(page.getByText("Most chosen")).toHaveCount(0)
    await expect(page.getByText("no automatic renewal")).toBeVisible()
    await expect(page.getByText("Free, no account needed")).toBeVisible()
  })

  test("terms include the withdrawal form", async ({ page }) => {
    await page.goto("/terms")
    await expect(page.getByTestId("withdrawal-form")).toContainText(
      "HeimPath Pass",
    )
  })
})

test.describe("pass paywall", () => {
  test.use({ storageState: { cookies: [], origins: [] } })

  test("user without a pass sees the paywall on /evaluate", async ({
    page,
  }) => {
    const email = randomEmail()
    const password = randomPassword()
    await createUser({ email, password })
    await logInUser(page, email, password)

    await page.goto("/evaluate")
    await expect(page.getByTestId("pass-paywall")).toBeVisible()
    await expect(page.locator("#purchasePrice")).toHaveCount(0)
    await expect(page.getByTestId("pass-card-buyer")).toBeVisible()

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
    await consent.click()
    await expect(buy).toBeEnabled()
  })
})
