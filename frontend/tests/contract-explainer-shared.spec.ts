/**
 * Shared contract analysis page (/contract-explainer/shared/<shareId>): the
 * public, read-only page behind the explainer's Share link.
 *
 * Logged out and self-contained: every API call is mocked, so no backend is
 * needed. The preview mirrors GET /contracts/shared/{id}: summary, overall
 * risk and at most three clauses, no owner data.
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
const EXPLAINER_ON = env.VITE_FEATURE_CONTRACT_EXPLAINER_ENABLED === "true"
const GERMAN_ON = env.VITE_FEATURE_GERMAN_ENABLED === "true"

const SHARE_ID = "Ab3_dE-f9Xk"
const MISSING_ID = "gone1234"
const SHARED_PATH = `/contract-explainer/shared/${SHARE_ID}`

const clause = (n: number, risk: "low" | "medium" | "high") => ({
  section_name: `Paragraf ${n}`,
  section_name_en: `Section ${n}`,
  original_text: `Originaltext der Klausel ${n}.`,
  plain_english_explanation: `Explanation of clause ${n}.`,
  risk_level: risk,
  risk_reason: `Reason for clause ${n}.`,
  is_unusual: false,
  unusual_terms: [],
  page_number: 1,
})

/** What the backend returns for a shared analysis (preview of 3 of 4). */
function preview(language: "en" | "de") {
  return {
    id: "00000000-0000-0000-0000-0000000000aa",
    filename: "Kaufvertrag analysis – 2026-12-10",
    share_id: SHARE_ID,
    summary: "A standard purchase contract for a flat in Berlin.",
    analyzed_clauses: [
      clause(1, "low"),
      clause(2, "medium"),
      clause(3, "high"),
    ],
    overall_risk_assessment: "medium",
    clause_count: 4,
    is_truncated: true,
    requires_subscription: true,
    upgrade_cta: "Sign up to see the full analysis.",
    language,
    created_at: "2026-12-10T10:00:00Z",
    disclaimer: "General information, not legal advice.",
  }
}

/** Answer the shared lookup; returns the API paths that were requested. */
async function mockApi(page: Page, language: "en" | "de" = "de") {
  const hits: string[] = []
  await page.route("**/api/v1/**", (route) => {
    const url = new URL(route.request().url()).pathname
    hits.push(url)
    if (url.endsWith(`/contracts/shared/${SHARE_ID}`)) {
      return route.fulfill({ json: preview(language) })
    }
    if (url.includes("/contracts/shared/")) {
      return route.fulfill({
        status: 404,
        json: { detail: "Shared analysis not found" },
      })
    }
    return route.fulfill({ status: 401, json: { detail: "Not authenticated" } })
  })
  return hits
}

async function useGerman(page: Page) {
  await page.addInitScript(() => {
    localStorage.setItem("heimpath.locale", "de")
  })
}

test.use({ storageState: { cookies: [], origins: [] } })

test.describe("shared contract analysis", () => {
  test.skip(!EXPLAINER_ON, "Contract explainer is off in this build")

  test("shows the read-only preview in English", async ({ page }) => {
    await mockApi(page, "de")
    await page.goto(SHARED_PATH)

    await expect(
      page.getByRole("heading", { level: 1, name: "Kaufvertrag analysis" }),
    ).toBeVisible()
    await expect(
      page.getByText("Shared contract analysis — read-only view"),
    ).toBeVisible()
    await expect(page.getByText("Overall: Medium Risk")).toBeVisible()
    // The stored analysis language, not the UI language.
    await expect(page.getByTestId("shared-contract-language")).toHaveText(
      "Analysis written in German",
    )
    await expect(
      page.getByText("A standard purchase contract for a flat in Berlin."),
    ).toBeVisible()
    // Clause cards: German section names for a German analysis.
    await expect(page.getByText("1. Paragraf 1")).toBeVisible()
    await expect(page.getByText("3. Paragraf 3")).toBeVisible()
    await expect(page.getByText("Explanation of clause 1.")).toBeVisible()
    await expect(
      page.getByText("This preview shows 3 of 4 clauses."),
    ).toBeVisible()

    const disclaimer = page.getByTestId("legal-disclaimer")
    await expect(disclaimer).toContainText(
      "General information, not legal advice",
    )
    await expect(disclaimer).toContainText("AI-generated translations")

    const cta = page.getByRole("link", { name: "Try HeimPath for free" })
    await expect(cta).toHaveAttribute("href", "/signup")

    await expect(page.locator('meta[name="robots"]').last()).toHaveAttribute(
      "content",
      /noindex/,
    )
    // Only the preview: no notary checklist, no upgrade blur, no actions.
    await expect(page.getByText("What to Ask Your Notary")).toHaveCount(0)
    await expect(page.getByRole("button", { name: "Delete" })).toHaveCount(0)
    await expect(page.getByRole("button", { name: "Share" })).toHaveCount(0)
  })

  test("unknown link shows not found", async ({ page }) => {
    await mockApi(page)
    await page.goto(`/contract-explainer/shared/${MISSING_ID}`)

    await expect(
      page.getByRole("heading", { name: "Shared analysis not found" }),
    ).toBeVisible()
    await expect(page.getByText(/was turned off by its owner/)).toBeVisible()
    await expect(
      page.getByRole("link", { name: "Try HeimPath for free" }),
    ).toBeVisible()
  })

  test("malformed id shows not found without an API call", async ({ page }) => {
    const hits = await mockApi(page)
    await page.goto("/contract-explainer/shared/not%20valid!")

    await expect(
      page.getByRole("heading", { name: "Shared analysis not found" }),
    ).toBeVisible()
    expect(hits.filter((p) => p.includes("/contracts/shared/"))).toHaveLength(0)
  })

  test.describe("in German", () => {
    test.skip(!GERMAN_ON, "German version is off in this build")

    test("shows the preview with German copy", async ({ page }) => {
      await useGerman(page)
      await mockApi(page, "en")
      await page.goto(SHARED_PATH)

      await expect(
        page.getByRole("heading", { level: 1, name: "Kaufvertragsanalyse" }),
      ).toBeVisible()
      await expect(
        page.getByText("Geteiltes Ergebnis – nur Lesezugriff"),
      ).toBeVisible()
      await expect(page.getByText("Gesamt: mittleres Risiko")).toBeVisible()
      await expect(page.getByTestId("shared-contract-language")).toHaveText(
        "Analyse auf Englisch verfasst",
      )
      await expect(
        page.getByText("Diese Vorschau zeigt 3 von 4 Klauseln."),
      ).toBeVisible()
      await expect(page.getByText("Erklärung (Englisch)").first()).toBeVisible()
      await expect(
        page.getByRole("link", { name: "HeimPath kostenlos testen" }),
      ).toHaveAttribute("href", "/signup")
      await expect(page).toHaveTitle("Geteilte Kaufvertragsanalyse - HeimPath")
    })

    test("unknown link shows not found in German", async ({ page }) => {
      await useGerman(page)
      await mockApi(page)
      await page.goto(`/contract-explainer/shared/${MISSING_ID}`)

      await expect(
        page.getByRole("heading", { name: "Geteilte Analyse nicht gefunden" }),
      ).toBeVisible()
      await expect(
        page.getByText(/wurde vom Eigentümer deaktiviert/),
      ).toBeVisible()
    })
  })
})

test.describe("shared contract analysis while the explainer is off", () => {
  test.skip(EXPLAINER_ON, "Contract explainer is on in this build")

  test("shows not available and makes no API call", async ({ page }) => {
    const hits = await mockApi(page)
    await page.goto(SHARED_PATH)

    await expect(
      page.getByRole("heading", { name: "Not available" }),
    ).toBeVisible()
    expect(hits.filter((p) => p.includes("/contracts/shared/"))).toHaveLength(0)
  })
})
