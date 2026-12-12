/**
 * Re-run a saved AI analysis in the reader's language (task #323).
 *
 * A contract or document analysis written in another language than the UI
 * shows a notice with a button that writes it again in the UI language.
 * Self-contained: auth is faked with the `logged_in` cookie and every API
 * call is mocked, so no backend (and no AI provider) is needed.
 */

import { expect, type Page, type Request, test } from "@playwright/test"

const isFlagOn = (name: string) =>
  process.env[`VITE_FEATURE_${name}_ENABLED`] === "true"

test.skip(!isFlagOn("GERMAN"), "German version is off in this build")
test.use({ storageState: { cookies: [], origins: [] } })

const USER = {
  id: "00000000-0000-0000-0000-000000000001",
  email: "buyer@example.com",
  is_active: true,
  is_superuser: false,
  full_name: "Test Buyer",
  email_verified: true,
  onboarding_completed: true,
  preferred_language: "en",
  subscription_tier: "free",
  pass_expires_at: null,
}
const GERMAN_USER = { ...USER, preferred_language: "de" }

type Reply = { status: number; json: unknown; delayMs?: number }

/** Fake a signed-in user; answer the given paths, everything else empty. */
async function mockApi(
  page: Page,
  user: typeof USER,
  routes: Record<string, () => Reply>,
) {
  await page.route("**/api/v1/**", async (route) => {
    const path = new URL(route.request().url()).pathname.replace(
      /^.*\/api\/v1/,
      "",
    )
    if (path === "/users/me") return route.fulfill({ json: user })
    const handler = routes[`${route.request().method()} ${path}`]
    if (handler) {
      const { status, json, delayMs } = handler()
      if (delayMs) await new Promise((r) => setTimeout(r, delayMs))
      return route.fulfill({ status, json })
    }
    if (route.request().method() === "GET") {
      return route.fulfill({ json: { data: [], total: 0, count: 0 } })
    }
    return route.fulfill({ json: {} })
  })
  await page.goto("/login")
  const domain = new URL(page.url()).hostname
  await page
    .context()
    .addCookies([{ name: "logged_in", value: "1", domain, path: "/" }])
}

function isReanalyze(request: Request) {
  return request.method() === "POST" && request.url().endsWith("/reanalyze")
}

/******************************************************************************
                              Contract explainer
******************************************************************************/

const ANALYSIS_ID = "00000000-0000-0000-0000-0000000000aa"
const CONTRACT_TEXT =
  "§ 2 Kaufpreis\nDer Kaufpreis beträgt 350.000 EUR und ist vor der Eintragung fällig."

function contractAnalysis(language: "en" | "de") {
  const german = language === "de"
  return {
    id: ANALYSIS_ID,
    filename: german
      ? "Kaufvertragsanalyse – 2026-12-10"
      : "Kaufvertrag analysis – 2026-12-10",
    share_id: null,
    summary: german
      ? "Ein üblicher Kaufvertrag über eine Eigentumswohnung."
      : "A standard purchase contract for a flat.",
    analyzed_clauses: [
      {
        section_name: "Kaufpreis",
        section_name_en: german ? "Kaufpreis" : "Purchase price",
        original_text: "Der Kaufpreis beträgt 350.000 EUR.",
        plain_english_explanation: german
          ? "Sie zahlen 350.000 EUR, bevor Sie im Grundbuch eingetragen sind."
          : "You pay EUR 350,000 before you are entered in the Grundbuch.",
        risk_level: "high",
        risk_reason: german
          ? "Die Zahlung ist vor der Eintragung fällig."
          : "Payment is due before the entry.",
        is_unusual: false,
        unusual_terms: [],
        page_number: null,
      },
    ],
    notary_checklist: [],
    overall_risk_assessment: "medium",
    overall_risk_explanation: null,
    purchase_price: 350000,
    clause_count: 1,
    is_truncated: false,
    language,
    created_at: "2026-12-10T10:00:00Z",
    expires_at: "2027-01-09T10:00:00Z",
  }
}

const UNAVAILABLE = {
  detail: { code: "analysis_unavailable", message: "Unavailable." },
}

/** Paste text and get an analysis back in ``analysisLanguage``. */
async function analyseIn(
  page: Page,
  user: typeof USER,
  analysisLanguage: "en" | "de",
  reanalyze: () => Reply,
) {
  await mockApi(page, user, {
    "POST /contracts/analyze-text": () => ({
      status: 201,
      json: contractAnalysis(analysisLanguage),
    }),
    [`POST /contracts/${ANALYSIS_ID}/reanalyze`]: reanalyze,
  })
  await page.goto("/contract-explainer")
  const german = user.preferred_language === "de"
  await page
    .getByRole("tab", { name: german ? "Text einfügen" : "Paste text" })
    .click()
  await page.locator("textarea").fill(CONTRACT_TEXT)
  await page
    .getByRole("button", { name: german ? "Text analysieren" : "Analyze text" })
    .click()
}

test.describe("contract explainer", () => {
  test.skip(
    !isFlagOn("CONTRACT_EXPLAINER"),
    "Contract explainer is off in this build",
  )

  test("a German reader re-runs an English analysis in German", async ({
    page,
  }) => {
    await analyseIn(page, GERMAN_USER, "en", () => ({
      status: 200,
      json: contractAnalysis("de"),
      delayMs: 400,
    }))

    const notice = page.getByTestId("analysis-language-notice")
    await expect(notice).toContainText("Diese Analyse ist auf Englisch.")
    await expect(page.getByTestId("analysis-language-hint")).toHaveText(
      "Risikobewertungen und Zitate bleiben gleich, nur die Sprache ändert sich. Für eine neue Analyse laden Sie den Vertrag erneut hoch.",
    )
    await expect(page.getByTestId("clause-explanation-label")).toHaveText(
      "Erklärung (Englisch)",
    )

    const request = page.waitForRequest(isReanalyze)
    await page
      .getByRole("button", { name: "Auf Deutsch neu erstellen" })
      .click()
    expect((await request).headers()["accept-language"]).toMatch(/^de\b/)
    await expect(notice).toContainText(
      "Die Analyse wird auf Deutsch neu erstellt.",
    )

    await expect(notice).toHaveCount(0)
    await expect(page.getByTestId("clause-explanation-label")).toHaveText(
      "Erklärung",
    )
    await expect(
      page.getByText(
        "Sie zahlen 350.000 EUR, bevor Sie im Grundbuch eingetragen sind.",
      ),
    ).toBeVisible()
    await expect(
      page.getByRole("heading", { name: "Kaufvertragsanalyse – 2026-12-10" }),
    ).toBeVisible()
  })

  test("a failed re-run shows a German toast and keeps the analysis", async ({
    page,
  }) => {
    await analyseIn(page, GERMAN_USER, "en", () => ({
      status: 503,
      json: UNAVAILABLE,
    }))

    await page
      .getByRole("button", { name: "Auf Deutsch neu erstellen" })
      .click()

    await expect(
      page.getByText(
        "Die Analyse konnte nicht neu erstellt werden. Ihre gespeicherte Analyse bleibt unverändert.",
        { exact: false },
      ),
    ).toBeVisible()
    await expect(
      page.getByText(
        "You pay EUR 350,000 before you are entered in the Grundbuch.",
      ),
    ).toBeVisible()
    await expect(
      page.getByRole("button", { name: "Auf Deutsch neu erstellen" }),
    ).toBeVisible()
  })

  test("an English reader of an English analysis sees no notice", async ({
    page,
  }) => {
    await analyseIn(page, USER, "en", () => ({ status: 500, json: {} }))

    await expect(page.getByText("1 clause analyzed")).toBeVisible()
    await expect(page.getByTestId("analysis-language-notice")).toHaveCount(0)
  })

  test("an English reader can re-run a German analysis in English", async ({
    page,
  }) => {
    await analyseIn(page, USER, "de", () => ({
      status: 200,
      json: contractAnalysis("en"),
    }))

    await expect(page.getByTestId("analysis-language-notice")).toContainText(
      "This analysis is in German.",
    )
    await expect(page.getByTestId("analysis-language-hint")).toHaveText(
      "This keeps the risk ratings and quotes and only changes the language. For a fresh analysis, upload the contract again.",
    )
    await page.getByRole("button", { name: "Re-run in English" }).click()
    await expect(page.getByTestId("analysis-language-notice")).toHaveCount(0)
    await expect(page.getByTestId("clause-explanation-label")).toHaveText(
      "Plain English",
    )
  })
})

/******************************************************************************
                              Documents
******************************************************************************/

const DOCUMENT_ID = "44444444-4444-4444-8444-444444444444"

function documentDetail(language: "en" | "de", withAnalysis = true) {
  const german = language === "de"
  return {
    id: DOCUMENT_ID,
    original_filename: "kaufvertrag.pdf",
    file_size_bytes: 51200,
    page_count: 1,
    document_type: "kaufvertrag",
    status: "completed",
    error_message: null,
    share_id: null,
    journey_step_id: null,
    created_at: "2026-12-01T10:00:00Z",
    expires_at: "2027-01-01T10:00:00Z",
    translation: {
      id: "77777777-7777-4777-8777-777777777777",
      document_id: DOCUMENT_ID,
      source_language: "de",
      target_language: "en",
      language,
      translated_pages: [
        {
          page_number: 1,
          original_text: "Kaufvertrag",
          translated_text: "Purchase contract",
        },
      ],
      clauses_detected: [],
      risk_warnings: [],
      kaufvertrag_analysis: withAnalysis
        ? {
            ...contractAnalysis(language),
            overall_risk_explanation: german
              ? "Weitgehend üblich."
              : "Largely standard.",
            is_ai_generated: true,
          }
        : null,
      type_analysis: null,
      glossary_links: [],
      processing_started_at: "2026-12-01T10:00:00Z",
      processing_completed_at: "2026-12-01T10:01:00Z",
      requires_manual_review: false,
      translation_confidence_score: 0.95,
    },
  }
}

test.describe("documents", () => {
  test.skip(!isFlagOn("DOCUMENTS"), "Documents are off in this build")

  test("a German reader re-runs an English document analysis", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await mockApi(page, GERMAN_USER, {
      [`GET /documents/${DOCUMENT_ID}`]: () => ({
        status: 200,
        json: documentDetail("en"),
      }),
      [`POST /documents/${DOCUMENT_ID}/reanalyze`]: () => ({
        status: 200,
        json: documentDetail("de"),
        delayMs: 400,
      }),
    })
    await page.goto(`/documents/${DOCUMENT_ID}`)

    const notice = page.getByTestId("analysis-language-notice")
    await expect(notice).toContainText("Diese Analyse ist auf Englisch.")
    await page.getByRole("tab", { name: "KI-Analyse" }).click()
    await expect(
      page.getByText("A standard purchase contract for a flat."),
    ).toBeVisible()

    // No horizontal overflow from the German notice on a phone.
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    )
    expect(overflow).toBeLessThanOrEqual(0)
    await page.screenshot({
      path: "test-results/ai-rerun-document-de-390.png",
      fullPage: true,
    })

    const request = page.waitForRequest(isReanalyze)
    await page
      .getByRole("button", { name: "Auf Deutsch neu erstellen" })
      .click()
    expect((await request).headers()["accept-language"]).toMatch(/^de\b/)

    await expect(notice).toHaveCount(0)
    await expect(
      page.getByText("Ein üblicher Kaufvertrag über eine Eigentumswohnung."),
    ).toBeVisible()
  })

  test("a document without AI analyses shows no notice", async ({ page }) => {
    await mockApi(page, GERMAN_USER, {
      [`GET /documents/${DOCUMENT_ID}`]: () => ({
        status: 200,
        json: documentDetail("en", false),
      }),
    })
    await page.goto(`/documents/${DOCUMENT_ID}`)

    await expect(page.getByText("Übersetzung abgeschlossen")).toBeVisible()
    await expect(page.getByTestId("analysis-language-notice")).toHaveCount(0)
  })
})
