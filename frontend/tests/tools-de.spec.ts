/**
 * German calculator landing pages (task #323): /de/tools, the calculator
 * pages and the Grunderwerbsteuer pages in German with hreflang links.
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
}

test.describe("German calculator pages", () => {
  test.skip(!GERMAN_ON, "German version is off in this build")

  test("/de/tools lists the calculators in German", async ({ page }) => {
    await page.goto("/de/tools")
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "Kostenlose Immobilienrechner",
    )
    await expect(page).toHaveTitle(
      "Kostenlose Immobilienrechner für Deutschland – HeimPath",
    )
    await expectGermanHead(page, "/tools")
    await expect(
      page.getByRole("heading", { name: "Kaufnebenkostenrechner" }),
    ).toBeVisible()
    await expect(page.getByText(/von 3,5\s%\sbis 6,5\s%/)).toBeVisible()
    await expect(
      page.getByRole("link", { name: /Baufinanzierungsrechner/ }),
    ).toHaveAttribute("href", "/de/tools/mortgage-calculator")
    await expect(page.getByText("Free German Property")).toHaveCount(0)
  })

  test("/de/tools/mortgage-calculator is in German", async ({ page }) => {
    await page.goto("/de/tools/mortgage-calculator")
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "Baufinanzierungsrechner",
    )
    await expect(page).toHaveTitle(/^Baufinanzierung Rechner mit Tilgungsplan/)
    await expectGermanHead(page, "/tools/mortgage-calculator")
    await expect(page.getByText("Alle Zahlen an einem Ort")).toBeVisible()
  })

  test("/de/tools/grunderwerbsteuer/saarland is in German", async ({
    page,
  }) => {
    await page.goto("/de/tools/grunderwerbsteuer/saarland")
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      /^Grunderwerbsteuer im Saarland: 6,5\s%$/,
    )
    await expect(page).toHaveTitle(/^Grunderwerbsteuer Saarland 2026: 6,5\s%/)
    await expectGermanHead(page, "/tools/grunderwerbsteuer/saarland")
    await expect(page.getByTestId("state-rate")).toHaveText(/^6,5\s%$/)
    await expect(page.getByText(/zahlen Sie 26\.000\s€/)).toBeVisible()
    await expect(
      page.getByRole("heading", { name: "Häufige Fragen" }),
    ).toBeVisible()
    await expect(
      page.getByText(
        /ebenso in Brandenburg, in Nordrhein-Westfalen und in Schleswig-Holstein\./,
      ),
    ).toBeVisible()
    await expect(
      page.getByRole("link", { name: /^Bayern: 3,5\s%$/ }),
    ).toHaveAttribute("href", "/de/tools/grunderwerbsteuer/bayern")

    const blocks = await page
      .locator('script[type="application/ld+json"]')
      .allTextContents()
    const faq = blocks
      .map((b) => JSON.parse(b))
      .find((b) => b["@type"] === "FAQPage")
    expect(faq.mainEntity[0].name).toBe(
      "Wie hoch ist die Grunderwerbsteuer im Saarland?",
    )
    expect(blocks.join("")).toContain(
      `${SITE}/de/tools/grunderwerbsteuer/saarland`,
    )
  })

  test("/de/tools/grunderwerbsteuer lists the states in German", async ({
    page,
  }) => {
    await page.goto("/de/tools/grunderwerbsteuer")
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "Grunderwerbsteuer 2026: Sätze aller 16 Bundesländer",
    )
    await expectGermanHead(page, "/tools/grunderwerbsteuer")
    await expect(
      page.getByRole("link", { name: "Nordrhein-Westfalen" }),
    ).toHaveAttribute("href", "/de/tools/grunderwerbsteuer/nordrhein-westfalen")
    await expect(page.getByText("Bavaria")).toHaveCount(0)
  })
})
