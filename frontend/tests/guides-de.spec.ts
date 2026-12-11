/**
 * German guide pages (task #323): city guides, mortgage pages, the mortgage
 * and bank account guides and the checklist page under /de, with German
 * URLs and hreflang; the English pages stay as they are.
 *
 * Runs only when VITE_FEATURE_GERMAN_ENABLED is on (the full CI suite turns
 * it on). Logged out, so no account language interferes.
 */

import { readFileSync } from "node:fs"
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

function readJson(file: string): unknown {
  return JSON.parse(
    readFileSync(
      path.join(FRONTEND_DIR, "src/common/constants", file),
      "utf-8",
    ),
  )
}

/** Key paths with array indexes, so lists must have the same length. */
function shape(value: unknown, prefix = ""): string[] {
  if (value === null || typeof value !== "object") return [prefix]
  return Object.entries(value as Record<string, unknown>).flatMap(([k, v]) =>
    shape(v, prefix ? `${prefix}.${k}` : k),
  )
}

test.use({ storageState: { cookies: [], origins: [] } })

test.describe("German guide content files", () => {
  test("every city guide has German text in the same shape", () => {
    const english = readJson("cityGuides.json") as Record<string, unknown>[]
    const german = readJson("cityGuides.de.json") as Record<string, unknown>
    expect(Object.keys(german).sort()).toEqual(
      english.map((g) => g.slug as string).sort(),
    )
    for (const guide of english) {
      const { name, newBuildNote, overview, watchOut, neighbourhoods } = guide
      const text = {
        name,
        newBuildNote,
        rentCap: { summary: (guide.rentCap as { summary: string }).summary },
        overview,
        watchOut,
        neighbourhoods,
        erbbaurecht: guide.erbbaurecht,
      }
      expect(shape(german[guide.slug as string]).sort()).toEqual(
        shape(text).sort(),
      )
    }
  })

  test("every mortgage page has German text", () => {
    const german = readJson("mortgageLandingPages.de.json") as Record<
      string,
      unknown
    >
    expect(Object.keys(german).sort()).toEqual([
      "110-percent-financing",
      "eu-blue-card",
    ])
  })
})

test.describe("German guide pages", () => {
  test.skip(!GERMAN_ON, "German version is off in this build")

  test("a city guide under /de is German", async ({ page }) => {
    await page.goto("/de/guides/muenchen")
    await expect(page.locator("html")).toHaveAttribute("lang", "de")
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "Immobilie kaufen in München: ein Ratgeber für Expats",
    )
    await expect(page.getByTestId("city-transfer-tax")).toHaveText("3,5 %")
    await expect(page.getByTestId("city-price-range")).toHaveText(
      /7\.300\s€–8\.500\s€/,
    )
    await expect(page.getByText("Grunderwerbsteuer (Bayern)")).toBeVisible()
    await expect(page.getByRole("link", { name: "Köln" })).toHaveAttribute(
      "href",
      "/de/guides/koeln",
    )
    await expect(page.getByText("Neighbourhoods")).toHaveCount(0)
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      "href",
      `${SITE}/de/guides/muenchen`,
    )
    await expect(page.locator('link[hreflang="en"]')).toHaveAttribute(
      "href",
      `${SITE}/guides/muenchen`,
    )
  })

  test("the city guide index lists the guides in German", async ({ page }) => {
    await page.goto("/de/guides")
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "Städte-Ratgeber: Immobilienkauf in den größten Städten Deutschlands",
    )
    await expect(page.getByRole("heading", { name: "München" })).toBeVisible()
  })

  test("the Blue Card mortgage page under /de is German", async ({ page }) => {
    await page.goto("/de/mortgages/eu-blue-card")
    await expect(page.locator("html")).toHaveAttribute("lang", "de")
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "Baufinanzierung mit der Blauen Karte EU",
    )
    await expect(
      page.getByRole("heading", { name: "Häufige Fragen" }),
    ).toBeVisible()
    await expect(
      page.getByRole("link", { name: "Vorfälligkeitsentschädigung erklärt" }),
    ).toHaveAttribute("href", "/de/glossary/vorfaelligkeitsentschaedigung")
    await expect(page.locator('link[hreflang="de"]')).toHaveAttribute(
      "href",
      `${SITE}/de/mortgages/eu-blue-card`,
    )
  })

  test("the mortgage guide's calculator works in German", async ({ page }) => {
    await page.goto("/de/mortgage-guide")
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "Ratgeber Baufinanzierung für ausländische Käufer",
    )
    await expect(
      page.getByRole("link", { name: "siehe Ratgeber zum Bankkonto" }),
    ).toHaveAttribute("href", "/de/bank-account-guide")

    await page.getByLabel("Aufenthaltsstatus").click()
    await page
      .getByRole("option", { name: /^EU-\/EWR-Staatsangehörige – 75 %/ })
      .click()
    await page.getByLabel("Ihr Bruttojahreseinkommen (€)").fill("80000")
    await page
      .getByLabel("Verfügbares Eigenkapital / Ersparnisse (€)")
      .fill("120000")
    await expect(page.getByText("3,8 % p. a. · 25 Jahre")).toBeVisible()
    await expect(page.getByText("Max. Kaufpreis")).toBeVisible()
  })

  test("the bank account guide and checklist are German", async ({ page }) => {
    await page.goto("/de/bank-account-guide")
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "Deutsches Bankkonto für ausländische Käufer",
    )
    await expect(page.getByText("0–16,90 € pro Monat")).toBeVisible()

    await page.goto("/de/checklist")
    await expect(page.locator("html")).toHaveAttribute("lang", "de")
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "Checkliste 2026 für den Immobilienkauf in Deutschland als Expat",
    )
    await expect(
      page.getByText("Kostenlose Checkliste anfordern", { exact: true }),
    ).toBeVisible()
    // The PDF is German too (#323): no "(auf Englisch)" labels left.
    await expect(page.getByText(/auf Englisch/)).toHaveCount(0)
    await expect(
      page.getByRole("link", { name: "Datenschutzerklärung" }),
    ).toHaveAttribute("href", "/de/privacy")
  })

  test("the English city guide is unchanged", async ({ page }) => {
    await page.goto("/guides/muenchen")
    await expect(page.locator("html")).toHaveAttribute("lang", "en")
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "Buying property in Munich: a guide for expats",
    )
    await expect(page.getByTestId("city-transfer-tax")).toHaveText("3.5%")
  })
})
