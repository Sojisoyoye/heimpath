/**
 * German glossary (task #323): /de/glossary and its term pages show the
 * terms in German (the API answers in the page's language), with German
 * URLs and hreflang links; the English pages stay as they are.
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

const AUFLASSUNG_DE =
  "Die förmliche Einigung von Käufer und Verkäufer über den Übergang des Eigentums an einer Immobilie."
const GRUNDBUCH_DE =
  "Das amtliche öffentliche Register, in dem Eigentum und Belastungen von Grundstücken eingetragen sind."
const GRUNDBUCH_EN =
  "The official public register recording property ownership and encumbrances."

test.use({ storageState: { cookies: [], origins: [] } })

/** The page's canonical and hreflang links point at `path` in each language. */
async function expectLanguageLinks(page: Page, path: string, current: string) {
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    "href",
    `${SITE}${current}`,
  )
  await expect(page.locator('link[hreflang="en"]')).toHaveAttribute(
    "href",
    `${SITE}${path}`,
  )
  await expect(page.locator('link[hreflang="de"]')).toHaveAttribute(
    "href",
    `${SITE}/de${path}`,
  )
  await expect(page.locator('link[hreflang="x-default"]')).toHaveAttribute(
    "href",
    `${SITE}${path}`,
  )
}

test.describe("German glossary", () => {
  test.skip(!GERMAN_ON, "German version is off in this build")

  test("/de/glossary lists the terms in German", async ({ page }) => {
    await page.goto("/de/glossary")
    await expect(page.locator("html")).toHaveAttribute("lang", "de")
    await expect(
      page.getByRole("heading", {
        level: 1,
        name: "Glossar Immobilienbegriffe",
      }),
    ).toBeVisible()
    await expect(page.getByText(AUFLASSUNG_DE)).toBeVisible()
    // No English equivalents next to the German terms.
    await expect(page.getByText("Declaration of Conveyance")).toHaveCount(0)
    // Term links keep the German URL.
    await expect(
      page.locator('a[href="/de/glossary/auflassung"]').first(),
    ).toBeVisible()
    await expectLanguageLinks(page, "/glossary", "/de/glossary")
  })

  test("a term page under /de is German", async ({ page }) => {
    await page.goto("/de/glossary/grundbuch")
    await expect(page.locator("html")).toHaveAttribute("lang", "de")
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "Grundbuch",
    )
    await expect(page).toHaveTitle("Grundbuch - HeimPath Glossar")
    await expect(page.getByText(GRUNDBUCH_DE)).toBeVisible()
    await expect(
      page.getByText(
        "Neben dem Bestandsverzeichnis hat das Grundbuch drei Abteilungen",
        {
          exact: false,
        },
      ),
    ).toBeVisible()
    await expect(page.getByText("Land Registry")).toHaveCount(0)
    await expect(page.getByText(GRUNDBUCH_EN)).toHaveCount(0)
    await expectLanguageLinks(
      page,
      "/glossary/grundbuch",
      "/de/glossary/grundbuch",
    )
  })

  test("a deep dive is German", async ({ page }) => {
    await page.goto("/de/glossary/hausgeld")
    const deepDive = page.getByTestId("glossary-deep-dive")
    await expect(deepDive).toContainText(
      "Für eine 75-m²-Wohnung fallen 330 € Hausgeld im Monat an.",
    )
    await expect(deepDive).toContainText(
      "Kann ich den aktuellen Wirtschaftsplan",
    )
  })

  test("the English term page is unchanged", async ({ page }) => {
    await page.goto("/glossary/grundbuch")
    await expect(page.locator("html")).toHaveAttribute("lang", "en")
    await expect(page.getByText(GRUNDBUCH_EN)).toBeVisible()
    await expect(page.getByText("Land Registry", { exact: true })).toBeVisible()
    await expectLanguageLinks(
      page,
      "/glossary/grundbuch",
      "/glossary/grundbuch",
    )
  })

  test("German copy links to the glossary without '(auf Englisch)'", async ({
    page,
  }) => {
    await page.goto("/de")
    const footer = page.getByRole("contentinfo")
    await expect(
      footer.getByRole("link", { name: "Glossar", exact: true }),
    ).toHaveAttribute("href", "/de/glossary")
    await expect(
      footer.getByRole("link", { name: "Gesetze", exact: true }),
    ).toHaveAttribute("href", "/de/laws")
    // City guides are not translated yet.
    await expect(
      footer.getByRole("link", { name: "Städteführer (auf Englisch)" }),
    ).toBeVisible()
  })
})
