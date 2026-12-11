/**
 * Shared document page (/documents/shared/<shareId>): the public, read-only
 * page behind the Documents Share link.
 *
 * Logged out and self-contained: every API call is mocked, so no backend is
 * needed. The preview mirrors GET /documents/shared/{id}: the first
 * translated page only, analyses blanked, no filename or owner data.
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
const DOCUMENTS_ON = env.VITE_FEATURE_DOCUMENTS_ENABLED === "true"
const GERMAN_ON = env.VITE_FEATURE_GERMAN_ENABLED === "true"

const SHARE_ID = "Xy7_kL-m2Pq"
const MISSING_ID = "gone5678"
const SHARED_PATH = `/documents/shared/${SHARE_ID}`
const SHARED_API = "/documents/shared/"

/** What the backend returns for a shared document (page 1 of 3). */
function preview() {
  return {
    id: "00000000-0000-0000-0000-0000000000bb",
    original_filename: "document.pdf",
    file_size_bytes: 52000,
    page_count: 3,
    document_type: "mietvertrag",
    status: "completed",
    error_message: null,
    share_id: SHARE_ID,
    journey_step_id: null,
    created_at: "2026-12-10T10:00:00Z",
    expires_at: "2027-12-10T10:00:00Z",
    translation: {
      id: "00000000-0000-0000-0000-0000000000cc",
      document_id: "00000000-0000-0000-0000-0000000000bb",
      source_language: "de",
      target_language: "en",
      language: "de",
      translated_pages: [
        {
          page_number: 1,
          original_text: "§ 1 Mietsache. Vermietet wird die Wohnung im 2. OG.",
          translated_text:
            "§ 1 Rental property. The flat on the 2nd floor is let.",
        },
      ],
      clauses_detected: [],
      risk_warnings: [],
      kaufvertrag_analysis: null,
      type_analysis: null,
      glossary_links: [],
      processing_started_at: "2026-12-10T09:59:00Z",
      processing_completed_at: "2026-12-10T10:00:00Z",
      requires_manual_review: false,
      translation_confidence_score: 0.95,
      partial_translation_coverage: 1,
      disclaimer: "General information, not legal advice.",
    },
    requires_subscription: true,
    upgrade_cta: "Sign up to see the full translation.",
  }
}

/** Answer the shared lookup; returns the API paths that were requested. */
async function mockApi(page: Page) {
  const hits: string[] = []
  await page.route("**/api/v1/**", (route) => {
    const url = new URL(route.request().url()).pathname
    hits.push(url)
    if (url.endsWith(`${SHARED_API}${SHARE_ID}`)) {
      return route.fulfill({ json: preview() })
    }
    if (url.includes(SHARED_API)) {
      return route.fulfill({
        status: 404,
        json: { detail: "Shared document not found" },
      })
    }
    return route.fulfill({ status: 401, json: { detail: "Not authenticated" } })
  })
  return hits
}

const sharedLookups = (hits: string[]) =>
  hits.filter((p) => p.includes(SHARED_API))

async function useGerman(page: Page) {
  await page.addInitScript(() => {
    localStorage.setItem("heimpath.locale", "de")
  })
}

test.use({ storageState: { cookies: [], origins: [] } })

test.describe("shared document", () => {
  test.skip(!DOCUMENTS_ON, "Documents are off in this build")

  test("shows the read-only preview in English", async ({ page }) => {
    await mockApi(page)
    await page.goto(SHARED_PATH)

    await expect(
      page.getByRole("heading", { level: 1, name: "Rental Agreement" }),
    ).toBeVisible()
    await expect(
      page.getByText("Shared document translation — read-only view"),
    ).toBeVisible()
    await expect(page.getByTestId("shared-document-language")).toHaveText(
      "German → English translation",
    )
    await expect(
      page.getByTestId("shared-document-analysis-language"),
    ).toHaveText("Analysis written in German")
    const original = page.getByTestId("shared-document-original")
    await expect(original).toContainText("Original (German)")
    await expect(original).toContainText("§ 1 Mietsache.")
    const translation = page.getByTestId("shared-document-translation")
    await expect(translation).toContainText("Translation (English)")
    await expect(translation).toContainText("The flat on the 2nd floor is let.")
    await expect(
      page.getByText("This preview shows 1 of 3 pages."),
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
    // Only the preview: no filename, no analyses, no owner actions.
    await expect(page.getByText("document.pdf")).toHaveCount(0)
    await expect(page.getByText("AI Analysis")).toHaveCount(0)
    await expect(page.getByRole("button", { name: "Delete" })).toHaveCount(0)
    await expect(page.getByRole("button", { name: "Share" })).toHaveCount(0)
  })

  test("unknown link shows not found", async ({ page }) => {
    await mockApi(page)
    await page.goto(`/documents/shared/${MISSING_ID}`)

    await expect(
      page.getByRole("heading", { name: "Shared document not found" }),
    ).toBeVisible()
    await expect(page.getByText(/was turned off by its owner/)).toBeVisible()
    await expect(
      page.getByRole("link", { name: "Try HeimPath for free" }),
    ).toBeVisible()
  })

  test("malformed id shows not found without an API call", async ({ page }) => {
    const hits = await mockApi(page)
    await page.goto("/documents/shared/not%20valid!")

    await expect(
      page.getByRole("heading", { name: "Shared document not found" }),
    ).toBeVisible()
    expect(sharedLookups(hits)).toHaveLength(0)
  })

  test("server error offers a retry", async ({ page }) => {
    await page.route("**/api/v1/**", (route) =>
      route.fulfill({ status: 500, json: { detail: "Server error" } }),
    )
    await page.goto(SHARED_PATH)

    await expect(
      page.getByRole("heading", { name: "Could not load this document" }),
    ).toBeVisible({ timeout: 15_000 })
    await expect(page.getByRole("button", { name: "Try again" })).toBeVisible()
  })

  test.describe("in German", () => {
    test.skip(!GERMAN_ON, "German version is off in this build")

    test("shows the preview with German copy", async ({ page }) => {
      await useGerman(page)
      await mockApi(page)
      await page.goto(SHARED_PATH)

      await expect(
        page.getByRole("heading", { level: 1, name: "Mietvertrag" }),
      ).toBeVisible()
      await expect(
        page.getByText("Geteiltes Ergebnis – nur Lesezugriff"),
      ).toBeVisible()
      await expect(page.getByTestId("shared-document-language")).toHaveText(
        "Übersetzung Deutsch → Englisch",
      )
      await expect(
        page.getByTestId("shared-document-analysis-language"),
      ).toHaveText("Analyse auf Deutsch verfasst")
      await expect(page.getByTestId("shared-document-original")).toContainText(
        "Original (Deutsch)",
      )
      await expect(
        page.getByTestId("shared-document-translation"),
      ).toContainText("Übersetzung (Englisch)")
      await expect(
        page.getByText("Diese Vorschau zeigt 1 von 3 Seiten."),
      ).toBeVisible()
      await expect(
        page.getByRole("link", { name: "HeimPath kostenlos testen" }),
      ).toHaveAttribute("href", "/signup")
      await expect(page).toHaveTitle("Geteilte Dokumentübersetzung - HeimPath")
    })

    test("unknown link shows not found in German", async ({ page }) => {
      await useGerman(page)
      await mockApi(page)
      await page.goto(`/documents/shared/${MISSING_ID}`)

      await expect(
        page.getByRole("heading", {
          name: "Geteiltes Dokument nicht gefunden",
        }),
      ).toBeVisible()
      await expect(
        page.getByText(/wurde vom Eigentümer deaktiviert/),
      ).toBeVisible()
    })
  })
})

test.describe("shared document while documents are off", () => {
  test.skip(DOCUMENTS_ON, "Documents are on in this build")

  test("shows not available and makes no API call", async ({ page }) => {
    const hits = await mockApi(page)
    await page.goto(SHARED_PATH)

    await expect(
      page.getByRole("heading", { name: "Not available" }),
    ).toBeVisible()
    expect(sharedLookups(hits)).toHaveLength(0)
  })
})
