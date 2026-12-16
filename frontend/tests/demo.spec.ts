/**
 * Try-before-buy demo E2E Test (viral plan §4 step 8, §5 Q2)
 *
 * From the landing page a logged-out visitor opens the public evaluation
 * with the hero's sample apartment and sees the free result at once: the same
 * numbers as the hero preview, the top red flag, the locked full report with
 * the pass offer and the tax disclaimer. Nothing is written through the API
 * (the stateless calculation is the only POST), and `demo_result_viewed` is
 * sent once.
 *
 * The event is read from the dev-only analytics log in src/lib/analytics.ts
 * (window.__heimpathAnalyticsLog), so it runs whether or not Umami is
 * configured for the dev server.
 */

import path from "node:path"
import { fileURLToPath } from "node:url"
import { expect, type Page, test } from "@playwright/test"
import { loadEnv } from "vite"

const FRONTEND_DIR = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
)
const env = loadEnv("development", FRONTEND_DIR, "VITE_")
const GERMAN_ON = env.VITE_FEATURE_GERMAN_ENABLED === "true"

/** The one POST the free result needs: it calculates and stores nothing. */
const CALCULATE_PATH = "/api/v1/calculators/property-evaluations/calculate"
const WRITE_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"])

test.use({ storageState: { cookies: [], origins: [] } })

/******************************************************************************
                              Helpers
******************************************************************************/

/** Collect API writes (other than the calculation) made by the page. */
function recordApiWrites(page: Page): string[] {
  const writes: string[] = []
  page.on("request", (request) => {
    const url = new URL(request.url())
    if (!url.pathname.startsWith("/api/")) return
    if (!WRITE_METHODS.has(request.method())) return
    if (url.pathname === CALCULATE_PATH) return
    writes.push(`${request.method()} ${url.pathname}`)
  })
  return writes
}

/** Start the dev-only analytics log before the app loads. */
async function logAnalytics(page: Page) {
  await page.addInitScript(() => {
    ;(
      window as unknown as { __heimpathAnalyticsLog: unknown[] }
    ).__heimpathAnalyticsLog = []
  })
}

async function analyticsEvents(page: Page): Promise<string[]> {
  return page.evaluate(() =>
    (
      (window as unknown as { __heimpathAnalyticsLog?: [string][] })
        .__heimpathAnalyticsLog ?? []
    ).map(([event]) => event),
  )
}

/** The hero preview's key numbers, as shown on the landing page. */
async function previewNumbers(page: Page): Promise<string[]> {
  const values = page
    .getByTestId("hero-evaluation-preview")
    .getByTestId("preview-key-value")
  await expect(values).toHaveCount(3)
  return values.allTextContents()
}

/******************************************************************************
                              Tests
******************************************************************************/

test.describe("try-before-buy demo", () => {
  test("opens the sample apartment from the landing page, free part only", async ({
    page,
  }) => {
    await logAnalytics(page)
    const writes = recordApiWrites(page)

    await page.goto("/")
    // One primary CTA in the hero; the demo link is a text link.
    const hero = page.getByTestId("landing-hero")
    await expect(hero.locator("[data-primary-cta]")).toHaveCount(1)
    const demoLink = hero.getByRole("link", {
      name: "Try it with a sample apartment",
    })
    await expect(demoLink).toBeVisible()
    await expect(demoLink).not.toHaveAttribute("data-primary-cta")
    const [cashNeeded, monthly, grossYield] = await previewNumbers(page)
    expect(cashNeeded).toBe("€60,587")
    expect(monthly).toBe("−€102")
    await expect(
      page.getByTestId("hero-evaluation-preview").getByText(/things to ask/),
    ).toHaveText("4 things to ask before you make an offer")

    await demoLink.click()
    await expect(page).toHaveURL(/\/tools\/roi-calculator\?sample=1$/)

    // The result shows straight away, marked as sample figures.
    const result = page.getByTestId("evaluation-result")
    await expect(result).toBeVisible({ timeout: 15000 })
    await expect(result).toHaveAttribute("data-report", "free")
    await expect(page.getByTestId("sample-flat-note")).toContainText(
      "Sample apartment",
    )
    await expect(page.getByTestId("evaluation-meta")).toHaveText(
      "Leipzig-Gohlis · 62 m² · €195,000 · to rent out",
    )
    await expect(page.getByTestId("evaluation-verdict")).toHaveText(
      "This apartment costs you €102 a month.",
    )

    // The free headline numbers match the hero preview.
    const numbers = page.getByTestId("evaluation-key-numbers")
    await expect(numbers).toContainText("Cash you need")
    await expect(numbers).toContainText(cashNeeded)
    await expect(numbers).toContainText("Per month, after tax")
    await expect(numbers).toContainText(monthly)
    await expect(numbers).toContainText("Gross yield")
    await expect(numbers).toContainText(grossYield)
    await expect(numbers).toContainText("Net 3.2%")

    // Top red flag only; the full report stays locked behind the pass.
    await expect(
      page.getByTestId("red-flags-card").locator("[data-testid^='red-flag-']"),
    ).toHaveCount(1)
    await expect(page.getByTestId("hidden-red-flags")).toContainText(
      "3 more things to ask",
    )
    const panel = page.getByTestId("pass-unlock-panel")
    await expect(panel).toBeVisible()
    await expect(panel.getByRole("link")).toHaveText(
      "Unlock the full report – €59",
    )
    await expect(page.getByTestId("multi-year-disclosure")).toHaveCount(0)

    await expect(page.getByTestId("legal-disclaimer")).toHaveAttribute(
      "data-variant",
      "tax",
    )
    await expect(page.getByTestId("legal-disclaimer")).toBeVisible()

    await expect
      .poll(() => analyticsEvents(page))
      .toContain("demo_result_viewed")
    // Fired once, even after the result re-renders.
    await page.waitForTimeout(1000)
    expect(
      (await analyticsEvents(page)).filter((e) => e === "demo_result_viewed"),
    ).toHaveLength(1)

    expect(writes).toEqual([])
  })

  test("the sample leaves the visitor's own draft alone", async ({ page }) => {
    await page.goto("/tools/roi-calculator")
    await page.locator("#squareMeters").fill("48")
    await page.locator("#purchasePrice").fill("250000")
    // The draft is saved after the form changes.
    await expect
      .poll(() =>
        page.evaluate(() =>
          localStorage.getItem("property-evaluation-standalone"),
        ),
      )
      .toContain("250000")

    await page.goto("/tools/roi-calculator?sample=1")
    await expect(page.getByTestId("evaluation-verdict")).toBeVisible({
      timeout: 15000,
    })
    // Editing the sample doesn't replace the draft either.
    await page.getByRole("button", { name: "Change the numbers" }).click()
    await expect(page.locator("#purchasePrice")).toHaveValue(/^195[,.]000$/)
    // The sample is in Saxony, with its 5.5% transfer tax.
    await expect(page.locator("#stateCode")).toHaveText(/^Sachsen \(5[.,]5/)
    await page.locator("#purchasePrice").fill("199000")
    await page.waitForTimeout(500)
    expect(
      await page.evaluate(() =>
        localStorage.getItem("property-evaluation-standalone"),
      ),
    ).toContain("250000")

    // "Use your own apartment" leaves the sample and brings the draft back.
    await page
      .getByTestId("sample-flat-note")
      .getByRole("button", { name: "Use your own apartment" })
      .click()
    await expect(page).toHaveURL(/\/tools\/roi-calculator$/)
    await expect(page.getByTestId("sample-flat-note")).toHaveCount(0)
    await expect(page.locator("#purchasePrice")).toHaveValue(/^250[,.]000$/)
    await expect(page.locator("#squareMeters")).toHaveValue("48")
  })

  test("the hero preview opens the demo too", async ({ page }) => {
    await page.goto("/")
    await page.getByTestId("hero-evaluation-preview").click()
    await expect(page).toHaveURL(/\/tools\/roi-calculator\?sample=1$/)
    await expect(page.getByTestId("evaluation-verdict")).toHaveText(
      "This apartment costs you €102 a month.",
      { timeout: 15000 },
    )
  })
})

test.describe("try-before-buy demo in German", () => {
  test.skip(!GERMAN_ON, "German version is off in this build")

  test("/de opens the sample apartment in German", async ({ page }) => {
    await logAnalytics(page)
    const writes = recordApiWrites(page)

    await page.goto("/de")
    const hero = page.getByTestId("landing-hero")
    const [cashNeeded, monthly] = await previewNumbers(page)
    await hero
      .getByRole("link", { name: "Mit einer Beispielwohnung ausprobieren" })
      .click()
    await expect(page).toHaveURL(/\/tools\/roi-calculator\?sample=1$/)

    await expect(page.getByTestId("evaluation-result")).toHaveAttribute(
      "data-report",
      "free",
      { timeout: 15000 },
    )
    await expect(page.getByTestId("sample-flat-note")).toContainText(
      "Beispielwohnung",
    )
    const numbers = page.getByTestId("evaluation-key-numbers")
    await expect(numbers).toContainText(cashNeeded)
    await expect(numbers).toContainText(monthly)
    // The top red flag is in German too, with German number formats.
    const flag = page.getByTestId("red-flag-negative_cashflow")
    await expect(flag).toContainText("Sie zahlen jeden Monat drauf")
    await expect(flag).toContainText(
      /etwa 102\s€ im Monat \(1\.221\s€ im Jahr\)/,
    )
    await expect(flag).not.toContainText("You pay in every month")
    await expect(page.getByTestId("pass-unlock-panel")).toBeVisible()
    await expect(page.getByTestId("legal-disclaimer")).toHaveAttribute(
      "data-variant",
      "tax",
    )
    await expect
      .poll(() => analyticsEvents(page))
      .toContain("demo_result_viewed")
    expect(writes).toEqual([])
  })
})
