/**
 * German pricing and legal pages (task #323): /de/pricing, /de/privacy,
 * /de/imprint and /de/terms in German with hreflang links, and links from
 * the German landing page that stay on the German pages.
 *
 * Runs only when VITE_FEATURE_GERMAN_ENABLED is on (the full CI suite turns
 * it on). Logged out, so no account language interferes.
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
const SITE = "https://heimpath.com"

test.use({ storageState: { cookies: [], origins: [] } })

/** lang="de", canonical on /de and hreflang links for both languages. */
async function expectGermanHead(page: Page, bare: string) {
  await expect(page.locator("html")).toHaveAttribute("lang", "de")
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    "href",
    `${SITE}/de${bare}`,
  )
  await expect(page.locator('link[hreflang="de"]')).toHaveAttribute(
    "href",
    `${SITE}/de${bare}`,
  )
  await expect(page.locator('link[hreflang="en"]')).toHaveAttribute(
    "href",
    `${SITE}${bare}`,
  )
  await expect(page.locator('link[hreflang="x-default"]')).toHaveAttribute(
    "href",
    `${SITE}${bare}`,
  )
}

test.describe("German pricing and legal pages", () => {
  test.skip(!GERMAN_ON, "German version is off in this build")

  test("/de/pricing shows the launch offer line in German", async ({
    page,
  }) => {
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
    await page.goto("/de/pricing")
    await expect(page.getByTestId("pass-card-buyer")).toContainText(/59\s€/)
    await expect(page.getByTestId("pass-launch-offer")).toHaveText(
      /^Einführungspreis für die ersten 100 Käufer, danach 89\s€\. Noch 37 verfügbar\.$/,
    )
  })

  test("/de/pricing is in German with the same price", async ({ page }) => {
    await page.goto("/de/pricing")
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "Ein Pass für Ihren gesamten Immobilienkauf.",
    )
    await expect(page).toHaveTitle(/^Preise – HeimPath/)
    await expectGermanHead(page, "/pricing")
    await expect(
      page.getByText(/89\s€ für 12 Monate, inkl\. MwSt\. · kein Abo/),
    ).toBeVisible()

    const card = page.getByTestId("pass-card-buyer")
    await expect(card).toContainText("HeimPath Pass")
    await expect(card).toContainText(/89\s€/)
    await expect(card).toContainText("für 12 Monate")
    await expect(card).toContainText("Kein Abo und keine automatische")
    await expect(card.getByRole("link", { name: "AGB" })).toHaveAttribute(
      "href",
      "/de/terms",
    )
    await expect(page.getByText("Ist das ein Abo?")).toBeVisible()
    await expect(page.getByText("€89")).toHaveCount(0)
    await expect(page.getByText("Common questions")).toHaveCount(0)
  })

  test("/de/privacy is the German privacy policy", async ({ page }) => {
    await page.goto("/de/privacy")
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "Datenschutzerklärung",
    )
    await expect(page).toHaveTitle("Datenschutzerklärung – HeimPath")
    await expectGermanHead(page, "/privacy")
    const main = page.getByRole("main")
    await expect(
      main.getByRole("heading", { name: "1. Verantwortlicher" }),
    ).toBeVisible()
    await expect(main).toContainText("Art. 6 Abs. 1 lit. b")
    await expect(main).toContainText("Stand: 12. Dezember 2026")
    const row = page.getByRole("row", { name: /Transaktions-E-Mails/ })
    await expect(row.getByRole("cell").first()).toHaveText("Resend")
    await expect(main.getByRole("link", { name: "Impressum" })).toHaveAttribute(
      "href",
      "/de/imprint",
    )
  })

  test("/de/imprint and /de/terms are in German", async ({ page }) => {
    await page.goto("/de/imprint")
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "Impressum",
    )
    await expect(page).toHaveTitle("Impressum – HeimPath")
    await expect(page.getByRole("main")).toContainText("§ 5 DDG")
    await expect(page.getByRole("main")).not.toContainText("TMG")

    await page.goto("/de/terms")
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "Allgemeine Geschäftsbedingungen",
    )
    const withdrawal = page.getByTestId("withdrawal-expiry")
    await expect(withdrawal).toContainText("§ 356 Abs. 4 BGB")
    await expect(withdrawal).toContainText(
      /Bei dem Pass zu 89\s€ für 12 Monate bedeutet/,
    )
    await expect(page.getByTestId("withdrawal-form")).toContainText(
      "Muster-Widerrufsformular",
    )
  })

  test("the German landing page links to the German pricing and legal pages", async ({
    page,
  }) => {
    await page.goto("/de")
    const footer = page.getByRole("contentinfo")
    for (const [name, href] of [
      ["Preise", "/de/pricing"],
      ["AGB", "/de/terms"],
      ["Datenschutz", "/de/privacy"],
      ["Impressum", "/de/imprint"],
    ]) {
      await expect(footer.getByRole("link", { name })).toHaveAttribute(
        "href",
        href,
      )
    }
    await footer.getByRole("link", { name: "Preise" }).click()
    await expect(page).toHaveURL(/\/de\/pricing$/)
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "Ein Pass für Ihren gesamten Immobilienkauf.",
    )
  })
})
