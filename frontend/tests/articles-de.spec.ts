/**
 * German articles (task #323): /de/articles and the article pages show the
 * articles in German (the API answers in the page's language), with German
 * URLs; the English pages stay as they are.
 *
 * Runs only when VITE_FEATURE_GERMAN_ENABLED is on (the full CI suite turns
 * it on). Logged out, so no account language interferes.
 */

import path from "node:path"
import { fileURLToPath } from "node:url"
import { expect, test } from "@playwright/test"
import { loadEnv } from "vite"

const FRONTEND_DIR = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
)
const env = loadEnv("development", FRONTEND_DIR, "VITE_")
const GERMAN_ON = env.VITE_FEATURE_GERMAN_ENABLED === "true"
const SITE = "https://heimpath.com"
const SLUG = "hidden-costs-buying-property-germany"

test.use({ storageState: { cookies: [], origins: [] } })

test.describe("German articles", () => {
  test.skip(!GERMAN_ON, "German version is off in this build")

  test("/de/articles finds articles by their German text", async ({ page }) => {
    // "Schlüsselübergabe" is only in the German text of the guide.
    await page.goto("/de/articles?tab=search&q=Schl%C3%BCssel%C3%BCbergabe")
    await expect(page.locator("html")).toHaveAttribute("lang", "de")
    await expect(
      page.getByRole("link", {
        name: "Immobilienkauf in Deutschland als Ausländer: der komplette Leitfaden",
      }),
    ).toHaveAttribute(
      "href",
      "/de/articles/complete-guide-buying-property-germany",
    )
    await expect(
      page.getByText("The Complete Guide to Buying Property"),
    ).toHaveCount(0)
  })

  test("an article page under /de is German", async ({ page }) => {
    await page.goto(`/de/articles/${SLUG}`)
    await expect(page.locator("html")).toHaveAttribute("lang", "de")
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "Versteckte Kosten beim Immobilienkauf in Deutschland: die komplette Übersicht",
    )
    await expect(page.getByText("§ 656c BGB", { exact: false })).toBeVisible()
    await expect(page.getByRole("cell", { name: "446.280 €" })).toBeVisible()
    await expect(page.getByText("Das Wichtigste in Kürze")).toBeVisible()
    await expect(
      page.getByText("Die Kaufnebenkosten erhöhen den Kaufpreis um 10–15 %"),
    ).toBeVisible()
    await expect(page.getByText("Purchase price")).toHaveCount(0)
    const banner = page.getByRole("region", {
      name: "Hinweis zur Registrierung",
    })
    await expect(banner).toContainText("Mehr aus HeimPath herausholen")
    await expect(
      banner.getByRole("link", { name: "Konto erstellen" }),
    ).toBeVisible()
    await expect(banner.getByRole("link", { name: "Anmelden" })).toBeVisible()
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      "href",
      `${SITE}/de/articles/${SLUG}`,
    )
    await expect(page.locator('link[hreflang="en"]')).toHaveAttribute(
      "href",
      `${SITE}/articles/${SLUG}`,
    )
  })

  test("the English article page is unchanged", async ({ page }) => {
    await page.goto(`/articles/${SLUG}`)
    await expect(page.locator("html")).toHaveAttribute("lang", "en")
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "Hidden Costs of Buying Property in Germany: The Full Breakdown",
    )
  })
})
