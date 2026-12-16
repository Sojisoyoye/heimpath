/**
 * German advanced calculators (task #323): rent vs. buy, the cross-border
 * tax guide and the shared ownership comparison page in German.
 *
 * Runs only when VITE_FEATURE_GERMAN_ENABLED is on. Uses fresh accounts or
 * no account, so other tests sharing the superuser never see German.
 */

import path from "node:path"
import { fileURLToPath } from "node:url"
import { expect, type Page, test } from "@playwright/test"
import { loadEnv } from "vite"

import { createUser } from "./utils/privateApi"
import { randomEmail, randomPassword } from "./utils/random"
import { logInUser, openUserMenu } from "./utils/user"

// Direct API calls below are authenticated by the session cookie, so they
// need the same CSRF header the app's API client sends.
test.use({ extraHTTPHeaders: { "X-Requested-With": "XMLHttpRequest" } })

const FRONTEND_DIR = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
)
const env = loadEnv("development", FRONTEND_DIR, "VITE_")
const GERMAN_ON = env.VITE_FEATURE_GERMAN_ENABLED === "true"
const ADVANCED_ON = env.VITE_FEATURE_ADVANCED_CALCULATORS_ENABLED === "true"

const OWNERSHIP_INPUT = {
  name: "Geteilter GmbH-Check",
  num_properties: 3,
  annual_rental_income: 60000,
  personal_marginal_tax_rate: 42,
  annual_appreciation: 2,
  holding_period: 15,
  total_property_value: 1200000,
}

test.use({ storageState: { cookies: [], origins: [] } })

async function logInGermanUser(page: Page) {
  const email = randomEmail()
  const password = randomPassword()
  await createUser({ email, password })
  await logInUser(page, email, password)
  await openUserMenu(page)
  await page.getByTestId("language-button").click()
  await page.getByTestId("language-de").click()
  await expect(page.locator("html")).toHaveAttribute("lang", "de")
}

test.describe("German advanced calculators", () => {
  test.skip(!GERMAN_ON, "German version is off in this build")

  test("rent vs. buy shows the comparison in German", async ({ page }) => {
    await page.goto("/de/tools/rent-vs-buy-calculator")
    await expect(
      page.getByRole("heading", { name: "Wohnung und Miete" }),
    ).toBeVisible()
    await expect(page.locator("#rvb-state")).toContainText("Grunderwerbsteuer")
    await expect(page.getByText(/Geben Sie einen Kaufpreis/)).toBeVisible()

    await page.locator("#rvb-price").fill("450000")
    await page.locator("#rvb-rent").fill("1800")

    const result = page.getByTestId("rent-vs-buy-result")
    await expect(
      result.getByText(/^(Kaufen|Mieten) spart Ihnen [\d.]+\s€ über 10 Jahre$/),
    ).toBeVisible()
    await expect(result.getByText("Nettokosten Kaufen")).toBeVisible()
    await expect(result.getByText("Ab wann Kaufen günstiger ist")).toBeVisible()
    await expect(
      result.getByRole("button", { name: "Analyse kopieren" }),
    ).toBeVisible()
    await expect(page.getByText("Buying saves you")).toHaveCount(0)
  })

  test("the cross-border tax guide is in German", async ({ page }) => {
    test.skip(!ADVANCED_ON, "Advanced calculators are off in this build")
    await logInGermanUser(page)

    await page.goto("/calculators?tab=tax-guide")
    await expect(page.getByText("Wählen Sie Ihr Heimatland")).toBeVisible()
    await page.getByRole("combobox").first().click()
    await page.getByRole("option", { name: /Türkei/ }).click()

    await expect(page.getByText("Türkei – Steuerprofil")).toBeVisible()
    await expect(
      page.getByRole("heading", { name: "Doppelbesteuerungsabkommen (DBA)" }),
    ).toBeVisible()
    await expect(page.getByText("Abkommen in Kraft (2011)")).toBeVisible()
    await expect(page.getByText("26,375 %")).toBeVisible()
    await expect(
      page.getByText(/Die Türkei rechnet die deutsche Steuer an/),
    ).toBeVisible()
    await expect(
      page.getByText("Steuerliche Behandlung mit und ohne Wohnsitz"),
    ).toBeVisible()
    await expect(page.getByText("Tax Profile")).toHaveCount(0)
  })

  test("a shared ownership comparison opens in German under /de", async ({
    page,
    browser,
  }) => {
    test.skip(!ADVANCED_ON, "Advanced calculators are off in this build")
    await logInGermanUser(page)

    const saved = await page.request.post(
      "/api/v1/calculators/ownership-comparison",
      { data: OWNERSHIP_INPUT },
    )
    expect(saved.status()).toBe(201)
    const { id } = (await saved.json()) as { id: string }
    const shared = await page.request.post(
      `/api/v1/calculators/ownership-comparison/${id}/share`,
    )
    expect(shared.status()).toBe(200)
    const { share_id: shareId } = (await shared.json()) as {
      share_id: string
    }

    const context = await browser.newContext({
      storageState: { cookies: [], origins: [] },
    })
    try {
      const visitor = await context.newPage()
      await visitor.goto(`/de/shared/ownership/${shareId}`)
      await expect(
        visitor.getByRole("heading", { name: OWNERSHIP_INPUT.name }),
      ).toBeVisible()
      await expect(visitor.getByText("Beim Verkauf vorn")).toBeVisible()
      await expect(
        visitor.getByText("Vorteil beim Gesamtvermögen"),
      ).toBeVisible()
      await expect(
        visitor.getByText(/ist (die GmbH|das Privatvermögen) steuerlich/),
      ).toBeVisible()
      await expect(
        visitor.getByText(/Geteilte Vergleiche zeigen nur relative/),
      ).toBeVisible()
      await expect(visitor.getByText("Ahead at exit")).toHaveCount(0)
    } finally {
      await context.close()
      await page.request.delete(
        `/api/v1/calculators/ownership-comparison/${id}`,
      )
    }
  })
})
