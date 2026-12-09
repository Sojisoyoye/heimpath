/**
 * Evaluation free vs. pass E2E Test (task #312, audit §5 Q2)
 *
 * Free for everyone (public ROI calculator and /evaluate): monthly cashflow,
 * cash needed, gross/net yield and the top red flag, with one unlock panel.
 * With paid access (here the superuser): the full report, PDF, save, exposé
 * email and AI import, and no unlock panel.
 */

import { expect, type Page, test } from "@playwright/test"

import { createUser } from "./utils/privateApi.ts"
import { randomEmail, randomPassword } from "./utils/random"
import { logInUser } from "./utils/user"

/** A listing with several red flags (price factor ~100, negative cashflow). */
async function fillListing(page: Page) {
  await page.locator("#squareMeters").fill("50")
  await page.locator("#purchasePrice").fill("600000")
  await page.locator("#rentPerSqm").fill("10")
}

async function expectFreeView(page: Page) {
  await expect(page.getByTestId("evaluation-free")).toBeVisible({
    timeout: 15000,
  })
  await expect(page.getByTestId("evaluation-cashflow")).toBeVisible()
  const free = page.getByTestId("evaluation-free")
  await expect(free).toContainText("Cash needed")
  await expect(free).toContainText("Gross Rental Yield")
  await expect(free).toContainText("Net Rental Yield")
  await expect(page.getByTestId("evaluation-full")).toHaveCount(0)

  // Top red flag only, the rest counted.
  await expect(
    page.getByTestId("red-flags-card").locator("[data-testid^='red-flag-']"),
  ).toHaveCount(1)
  await expect(page.getByTestId("hidden-red-flags")).toContainText(
    "with the HeimPath Pass",
  )

  // One call to action, with the full price wording.
  const panel = page.getByTestId("pass-unlock-panel")
  await expect(panel).toHaveCount(1)
  await expect(panel).toContainText(
    "Unlock with the HeimPath Pass – €89 for 12 months, incl. VAT where applicable",
  )

  // Pass features are not offered.
  await expect(
    page.getByRole("button", { name: "Download as PDF" }),
  ).toHaveCount(0)
  await expect(page.getByTestId("import-listing-button")).toHaveCount(0)
  await expect(
    page.getByRole("button", { name: /Save Evaluation/ }),
  ).toHaveCount(0)
  await expect(page.getByText("Annual Cashflow")).toHaveCount(0)
}

test.describe("free evaluation", () => {
  test.use({ storageState: { cookies: [], origins: [] } })

  test("anonymous visitors get the free part on the ROI calculator", async ({
    page,
  }) => {
    await page.goto("/tools/roi-calculator")
    await fillListing(page)
    await expectFreeView(page)
    await expect(
      page.getByTestId("pass-unlock-panel").getByRole("link"),
    ).toHaveAttribute("href", "/pricing")
  })

  test("signed-in users without a pass get the free part on /evaluate", async ({
    page,
  }) => {
    const email = randomEmail()
    const password = randomPassword()
    await createUser({ email, password })
    await logInUser(page, email, password)

    await page.goto("/evaluate")
    await expect(page.getByTestId("pass-paywall")).toHaveCount(0)
    await fillListing(page)
    await expectFreeView(page)
    await expect(
      page.getByTestId("pass-unlock-panel").getByRole("link"),
    ).toHaveAttribute("href", "/settings?tab=plan")
  })
})

test.describe("full evaluation with paid access", () => {
  test("shows the full report and the pass features", async ({ page }) => {
    await page.goto("/evaluate")
    await fillListing(page)
    await expect(page.getByTestId("evaluation-full")).toBeVisible({
      timeout: 15000,
    })
    await expect(page.getByTestId("evaluation-full")).toContainText(
      "KPI Summary",
    )
    await expect(
      page.getByTestId("red-flags-card").locator("[data-testid^='red-flag-']"),
    ).not.toHaveCount(1)
    await expect(page.getByTestId("hidden-red-flags")).toHaveCount(0)
    await expect(page.getByTestId("pass-unlock-panel")).toHaveCount(0)
    await expect(
      page.getByRole("button", { name: "Download as PDF" }),
    ).toBeVisible()
    await expect(page.getByTestId("import-listing-button")).toBeVisible()
    await expect(
      page.getByRole("button", { name: /Save Evaluation/ }),
    ).toBeVisible()
  })
})
