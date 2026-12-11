/**
 * Evaluation free vs. pass E2E Test (task #312, audit §5 Q2)
 *
 * Free for everyone (public ROI calculator and /evaluate): the verdict, the
 * four numbers (monthly cashflow, cash needed, gross/net yield, price vs.
 * rent) and the top red flag, with one unlock section.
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

async function seeResult(page: Page) {
  await page.getByRole("button", { name: "See the result" }).click()
  await expect(page.getByTestId("evaluation-verdict")).toBeVisible({
    timeout: 15000,
  })
}

/** Open the locked import teaser and return its dialog. */
async function openLockedImport(page: Page) {
  const locked = page.getByTestId("import-listing-locked")
  await expect(locked).toBeVisible()
  await expect(locked).toContainText("Fill in from a listing")
  await expect(locked).toContainText("Pass")
  await locked.click()
  const dialog = page.getByTestId("import-listing-locked-dialog")
  await expect(dialog).toBeVisible()
  await expect(dialog).toContainText("exposé PDF")
  // Nothing to paste into: the import itself stays pass-only.
  await expect(dialog.locator("textarea")).toHaveCount(0)
  return dialog
}

async function expectFreeView(page: Page) {
  // AI import needs the pass: shown locked on the inputs step, not usable.
  await expect(page.getByTestId("import-listing-button")).toHaveCount(0)
  await expect(page.getByTestId("import-listing-locked")).toBeVisible()
  await seeResult(page)

  const result = page.getByTestId("evaluation-result")
  await expect(result).toHaveAttribute("data-report", "free")
  // The verdict and the four numbers are free. Whatever the verdict says, its
  // amount is the monthly number shown under it.
  const verdict = page.getByTestId("evaluation-verdict")
  await expect(verdict).toHaveText(
    /^This apartment (costs you|pays you) €[\d,]+ a month\.$|^This apartment roughly pays for itself\.$/,
  )
  const numbers = page.getByTestId("evaluation-key-numbers")
  const amount = (await verdict.textContent())?.match(/€[\d,]+/)?.[0]
  if (amount) await expect(numbers).toContainText(amount)
  await expect(numbers).toContainText("Cash you need")
  await expect(numbers).toContainText("Per month, after tax")
  await expect(numbers).toContainText("Gross yield")
  await expect(numbers).toContainText("Net ")
  await expect(numbers).toContainText("Price vs. yearly rent")

  // Top red flag only; the rest are listed as locked.
  await expect(
    page.getByTestId("red-flags-card").locator("[data-testid^='red-flag-']"),
  ).toHaveCount(1)
  await expect(page.getByTestId("hidden-red-flags")).toContainText(
    /\d+ more things? to ask/,
  )

  // One calm unlock section in place of the pass-only parts, and it holds
  // the screen's only primary button, with the full price wording.
  const panel = page.getByTestId("pass-unlock-panel")
  await expect(panel).toHaveCount(1)
  await expect(panel).toContainText("In the full report")
  await expect(panel).toContainText("€89 for 12 months, incl. VAT")
  await expect(page.locator("[data-primary-cta]:visible")).toHaveCount(1)
  await expect(page.locator("[data-primary-cta]:visible")).toHaveText(
    "Unlock the full report – €89",
  )

  // Pass-only parts are not shown.
  await expect(page.getByTestId("evaluation-breakdown")).toHaveCount(0)
  await expect(page.getByTestId("multi-year-disclosure")).toHaveCount(0)
  await expect(page.getByTestId("expose-request-card")).toHaveCount(0)
  await expect(
    page.getByRole("button", { name: "Write the email" }),
  ).toHaveCount(0)
  await expect(page.getByRole("button", { name: "Download PDF" })).toHaveCount(
    0,
  )
  await expect(page.getByRole("button", { name: "Share link" })).toHaveCount(0)
  // Save is outline and leads to the offer.
  await expect(page.getByTestId("save-evaluation")).not.toHaveAttribute(
    "data-primary-cta",
  )
  await expect(page.getByTestId("legal-disclaimer")).toHaveAttribute(
    "data-variant",
    "tax",
  )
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
    // Without an account there is no free save: the button says what it does.
    await expect(page.getByTestId("save-evaluation")).toHaveText(
      "Unlock saving",
    )
  })

  test("anonymous visitors see listing import as a pass feature", async ({
    page,
  }) => {
    await page.goto("/tools/roi-calculator")
    const dialog = await openLockedImport(page)
    await expect(
      dialog.getByRole("link", { name: /HeimPath Pass/ }),
    ).toHaveAttribute("href", "/pricing")
    // Pass holders who are signed out come back here after logging in.
    await expect(dialog.getByRole("link", { name: "Log in" })).toHaveAttribute(
      "href",
      "/login?redirect=%2Ftools%2Froi-calculator",
    )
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

    await page.getByRole("button", { name: "Change the numbers" }).click()
    const dialog = await openLockedImport(page)
    await expect(
      dialog.getByRole("link", { name: /HeimPath Pass/ }),
    ).toHaveAttribute("href", "/settings?tab=plan")
    await expect(dialog.getByRole("link", { name: "Log in" })).toHaveCount(0)
  })
})

test.describe("full evaluation with paid access", () => {
  test("shows the full report and the pass features", async ({ page }) => {
    await page.goto("/evaluate")
    await expect(page.getByTestId("import-listing-button")).toBeVisible()
    await expect(page.getByTestId("import-listing-locked")).toHaveCount(0)
    await fillListing(page)
    await seeResult(page)
    await expect(page.getByTestId("evaluation-result")).toHaveAttribute(
      "data-report",
      "full",
    )
    await expect(page.getByTestId("evaluation-breakdown")).toBeVisible()
    const multiYear = page.getByTestId("multi-year-disclosure")
    await multiYear.getByText(/^Over \d+ years/).click()
    await expect(multiYear).toContainText("Left after selling in year")
    await expect(
      page.getByTestId("red-flags-card").locator("[data-testid^='red-flag-']"),
    ).not.toHaveCount(1)
    await expect(page.getByTestId("hidden-red-flags")).toHaveCount(0)
    await expect(page.getByTestId("pass-unlock-panel")).toHaveCount(0)
    await expect(
      page.getByRole("button", { name: "Download PDF" }),
    ).toBeVisible()
    await expect(page.getByRole("button", { name: "Share link" })).toBeVisible()
    await expect(
      page.getByRole("button", { name: "Write the email" }),
    ).toBeVisible()
    await expect(page.getByTestId("save-evaluation")).toHaveAttribute(
      "data-primary-cta",
      "",
    )
  })
})
