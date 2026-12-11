/**
 * German laws (task #323): /de/laws and the law pages show the laws in
 * German (the API answers in the page's language), with German URLs; the
 * English pages stay as they are.
 *
 * Runs only when VITE_FEATURE_GERMAN_ENABLED is on (the full CI suite turns
 * it on). Logged out, so no account language interferes.
 */

import path from "node:path"
import { fileURLToPath } from "node:url"
import { expect, test } from "@playwright/test"
import { loadEnv } from "vite"

import { LawsService, OpenAPI } from "../src/client"

const FRONTEND_DIR = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
)
const env = loadEnv("development", FRONTEND_DIR, "VITE_")
const GERMAN_ON = env.VITE_FEATURE_GERMAN_ENABLED === "true"
const SITE = "https://heimpath.com"

OpenAPI.BASE = process.env.BACKEND_URL ?? "http://localhost:8000"

test.use({ storageState: { cookies: [], origins: [] } })

/** The id of the seeded law with this citation. */
async function lawId(citation: string): Promise<string> {
  const laws = await LawsService.listLaws({ pageSize: 100 })
  const law = laws.data.find((item) => item.citation === citation)
  if (!law) throw new Error(`No seeded law ${citation}`)
  return law.id
}

test.describe("German laws", () => {
  test.skip(!GERMAN_ON, "German version is off in this build")

  test("/de/laws finds and lists laws in German", async ({ page }) => {
    // A word only the German text has.
    await page.goto("/de/laws?tab=search&q=Gefahrtragung")
    await expect(page.locator("html")).toHaveAttribute("lang", "de")
    await expect(
      page.getByRole("link", {
        name: /Pflichten von Käufer und Verkäufer im Kaufvertrag/,
      }),
    ).toBeVisible()
    await expect(
      page.getByText("Contractual Obligations in Purchase Agreements"),
    ).toHaveCount(0)
  })

  test("a law page under /de is German", async ({ page }) => {
    const id = await lawId("§ 573 BGB")
    await page.goto(`/de/laws/${id}`)
    await expect(page.locator("html")).toHaveAttribute("lang", "de")
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "Kündigung durch den Vermieter",
    )
    await expect(
      page.getByText("Der deutsche Mieterschutz macht es Vermietern", {
        exact: false,
      }),
    ).toBeVisible()
    await expect(page.locator('link[hreflang="de"]')).toHaveAttribute(
      "href",
      `${SITE}/de/laws/${id}`,
    )
  })

  test("court rulings on a law page are German", async ({ page }) => {
    await page.goto(`/de/laws/${await lawId("§ 558 BGB")}`)
    await page.getByRole("tab", { name: /Urteile/ }).click()
    await expect(page.getByText("VIII ZR 217/14")).toBeVisible()
    await expect(
      page.getByText("Der BGH bestätigte die Berliner Verordnung", {
        exact: false,
      }),
    ).toBeVisible()
  })

  test("transfer tax rates by state are German", async ({ page }) => {
    await page.goto(`/de/laws/${await lawId("§ 1 GrEStG")}`)
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "Grunderwerbsteuer",
    )
    await page.getByRole("tab", { name: /Länderregelungen/ }).click()
    await expect(
      page.getByText(
        "Thüringen erhebt seit Januar 2024 eine Grunderwerbsteuer von 5,0 % (zuvor 6,5 %).",
      ),
    ).toBeVisible()
  })

  test("the English law page is unchanged", async ({ page }) => {
    await page.goto(`/laws/${await lawId("§ 573 BGB")}`)
    await expect(page.locator("html")).toHaveAttribute("lang", "en")
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "Termination by Landlord",
    )
    await expect(
      page.getByText("Ordentliche Kündigung des Vermieters"),
    ).toBeVisible()
  })
})
