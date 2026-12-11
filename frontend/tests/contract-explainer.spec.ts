/**
 * Contract Explainer failure handling (audit P0-5).
 *
 * When the analysis service fails, the page shows an inline alert, keeps the
 * user's input for a retry, and never shows an empty analysis. Old saved
 * analyses with no clauses get an explanatory empty state.
 *
 * Self-contained: auth is faked with the `logged_in` cookie and every API call
 * is mocked, so no backend is needed.
 */

import { expect, type Page, test } from "@playwright/test"

const isFlagOn = (name: string) =>
  process.env[`VITE_FEATURE_${name}_ENABLED`] === "true"

test.skip(
  !isFlagOn("CONTRACT_EXPLAINER"),
  "Contract explainer is off in this build",
)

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

const UNAVAILABLE = {
  detail: {
    code: "analysis_unavailable",
    message:
      "The contract analysis service is unavailable right now. Nothing was saved. Please try again in a few minutes.",
  },
}

const CONTRACT_TEXT =
  "§ 1 Kaufgegenstand\nDer Verkäufer verkauft die Wohnung Nr. 4.\n§ 2 Kaufpreis\nDer Kaufpreis beträgt 350.000 EUR."

const EMPTY_ANALYSIS = {
  id: "00000000-0000-0000-0000-0000000000aa",
  filename: "Kaufvertrag analysis – 2026-12-10",
  share_id: null,
  summary: null,
  analyzed_clauses: [],
  notary_checklist: [],
  overall_risk_assessment: null,
  overall_risk_explanation: null,
  purchase_price: null,
  clause_count: 0,
  is_truncated: false,
  created_at: "2026-12-10T10:00:00Z",
  expires_at: "2027-01-09T10:00:00Z",
}

/** Fake a signed-in user and answer every API call; returns analyse hits. */
async function mockApi(
  page: Page,
  analyse: (path: string) => { status: number; json: unknown },
  user: typeof USER = USER,
) {
  const hits: string[] = []
  await page.route("**/api/v1/**", (route) => {
    const path = new URL(route.request().url()).pathname
    if (path.endsWith("/users/me")) return route.fulfill({ json: user })
    if (path.includes("/contracts/analyze")) {
      hits.push(path)
      const { status, json } = analyse(path)
      return route.fulfill({ status, json })
    }
    if (path.endsWith("/contracts/")) {
      return route.fulfill({
        json: { data: [], total: 0, page: 1, page_size: 20 },
      })
    }
    return route.fulfill({ json: {} })
  })
  return hits
}

async function signIn(page: Page) {
  await page.goto("/login")
  const domain = new URL(page.url()).hostname
  await page
    .context()
    .addCookies([{ name: "logged_in", value: "1", domain, path: "/" }])
}

test("pasted text: a 503 shows an alert, keeps the text, shows no analysis", async ({
  page,
}) => {
  const hits = await mockApi(page, () => ({ status: 503, json: UNAVAILABLE }))
  await signIn(page)
  await page.goto("/contract-explainer")

  await page.getByRole("tab", { name: "Paste text" }).click()
  const textarea = page.getByPlaceholder(/Paste the German Kaufvertrag text/)
  await textarea.fill(CONTRACT_TEXT)
  await page.getByRole("button", { name: "Analyze text" }).click()

  const alert = page.getByTestId("contract-analysis-error")
  await expect(alert).toBeVisible()
  await expect(alert).toHaveAttribute("role", "alert")
  await expect(alert).toContainText("Nothing was saved")
  expect(hits).toHaveLength(1)

  // The text is kept so the user can retry; no analysis view appears.
  await expect(textarea).toHaveValue(CONTRACT_TEXT)
  await expect(page.getByRole("button", { name: "Analyze text" })).toBeEnabled()
  await expect(page.getByText(/clauses? analy[sz]ed/)).toHaveCount(0)
  await expect(page.getByText("Kaufvertrag analysis")).toHaveCount(0)
  await expect(
    page.getByRole("button", { name: /Analyze another contract/ }),
  ).toHaveCount(0)
})

test("PDF upload: a 503 shows an alert and offers a retry with the same file", async ({
  page,
}) => {
  const hits = await mockApi(page, () => ({ status: 503, json: UNAVAILABLE }))
  await signIn(page)
  await page.goto("/contract-explainer")

  await page.locator('input[type="file"]').setInputFiles({
    name: "kaufvertrag.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from("%PDF-1.4\n%%EOF"),
  })

  const alert = page.getByTestId("contract-analysis-error")
  await expect(alert).toBeVisible()
  await expect(alert).toContainText("Nothing was saved")
  await expect(page.getByText("kaufvertrag.pdf")).toBeVisible()
  await expect(page.getByText(/clauses? analy[sz]ed/)).toHaveCount(0)

  await page.getByRole("button", { name: "Try again" }).click()
  await expect(alert).toBeVisible()
  expect(hits).toHaveLength(2)
})

test("an analysis with no clauses shows an explanatory empty state", async ({
  page,
}) => {
  await mockApi(page, () => ({ status: 201, json: EMPTY_ANALYSIS }))
  await signIn(page)
  await page.goto("/contract-explainer")

  await page.getByRole("tab", { name: "Paste text" }).click()
  await page
    .getByPlaceholder(/Paste the German Kaufvertrag text/)
    .fill(CONTRACT_TEXT)
  await page.getByRole("button", { name: "Analyze text" }).click()

  await expect(page.getByTestId("contract-analysis-empty")).toContainText(
    "This analysis has no clauses. The analysis service may have failed; run it again.",
  )
  await expect(page.getByText("0 clauses analyzed")).toHaveCount(0)
})

/** One clause, as the API returns it; `language` is left out on old rows. */
function oneClauseAnalysis(language?: "en" | "de") {
  return {
    ...EMPTY_ANALYSIS,
    ...(language ? { language } : {}),
    analyzed_clauses: [
      {
        section_name: "Kaufpreis",
        section_name_en: language === "de" ? "Kaufpreis" : "Purchase price",
        original_text: "Der Kaufpreis beträgt 350.000 EUR.",
        plain_english_explanation:
          language === "de"
            ? "Der Kaufpreis beträgt 350.000 EUR."
            : "The price is EUR 350,000.",
        risk_level: "low",
        risk_reason: "",
        is_unusual: false,
        unusual_terms: [],
        page_number: null,
      },
    ],
    clause_count: 1,
  }
}

/** Analyse pasted text in the English UI and return the explanation label. */
async function englishExplanationLabel(page: Page, json: unknown) {
  await mockApi(page, () => ({ status: 201, json }))
  await signIn(page)
  await page.goto("/contract-explainer")
  await page.getByRole("tab", { name: "Paste text" }).click()
  await page
    .getByPlaceholder(/Paste the German Kaufvertrag text/)
    .fill(CONTRACT_TEXT)
  await page.getByRole("button", { name: "Analyze text" }).click()
  return page.getByTestId("clause-explanation-label")
}

test("the explanation label follows the analysis language, not the UI", async ({
  page,
}) => {
  const label = await englishExplanationLabel(page, oneClauseAnalysis("de"))
  await expect(label).toHaveText("Explanation (German)")
  await expect(page.getByText("1. Kaufpreis")).toBeVisible()
})

test("an analysis saved without a language is labelled English", async ({
  page,
}) => {
  const label = await englishExplanationLabel(page, oneClauseAnalysis())
  await expect(label).toHaveText("Plain English")
  await expect(page.getByText("1. Purchase price")).toBeVisible()
})

test.describe("German", () => {
  test.skip(!isFlagOn("GERMAN"), "German version is off in this build")

  // A mocked account that saved German; the shared superuser is never touched.
  const GERMAN_USER = { ...USER, preferred_language: "de" }

  const ANALYSIS = {
    ...EMPTY_ANALYSIS,
    summary: "A standard purchase contract.",
    analyzed_clauses: [
      {
        section_name: "Kaufpreis",
        section_name_en: "Purchase price",
        original_text: "Der Kaufpreis beträgt 350.000 EUR.",
        plain_english_explanation: "The price is EUR 350,000.",
        risk_level: "high",
        risk_reason: "Payment is due before the Grundbuch entry.",
        is_unusual: true,
        unusual_terms: [],
        page_number: null,
      },
    ],
    overall_risk_assessment: "medium",
    purchase_price: 350000,
    clause_count: 4,
    is_truncated: true,
  }

  test("a 503 shows the German alert and retry", async ({ page }) => {
    await mockApi(page, () => ({ status: 503, json: UNAVAILABLE }), GERMAN_USER)
    await signIn(page)
    await page.goto("/contract-explainer")

    await expect(
      page.getByRole("heading", { name: "Vertragserklärung" }),
    ).toBeVisible()
    // The route title is set on load, so check it once German is the
    // starting language (the account language is now saved on the device).
    await page.reload()
    await expect(page).toHaveTitle("Vertragserklärung - HeimPath")
    await page.locator('input[type="file"]').setInputFiles({
      name: "kaufvertrag.pdf",
      mimeType: "application/pdf",
      buffer: Buffer.from("%PDF-1.4\n%%EOF"),
    })

    await expect(page.getByTestId("contract-analysis-error")).toContainText(
      "Es wurde nichts gespeichert",
    )
    await expect(
      page.getByRole("button", { name: "Erneut versuchen" }),
    ).toBeVisible()
  })

  test("the analysis view uses German labels and formats", async ({ page }) => {
    await mockApi(page, () => ({ status: 201, json: ANALYSIS }), GERMAN_USER)
    await signIn(page)
    await page.goto("/contract-explainer")

    await page.getByRole("tab", { name: "Text einfügen" }).click()
    await page.getByPlaceholder(/Text des Kaufvertrags/).fill(CONTRACT_TEXT)
    await page.getByRole("button", { name: "Text analysieren" }).click()

    await expect(page.getByText("4 Klauseln analysiert")).toBeVisible()
    await expect(page.getByText("Gesamt: mittleres Risiko")).toBeVisible()
    await expect(page.getByText("Erkannter Kaufpreis: 350.000 €")).toBeVisible()
    await expect(page.getByText("1. Kaufpreis")).toBeVisible()
    await expect(page.getByText("Hohes Risiko")).toBeVisible()
    await expect(
      page.getByText("3 weitere Klauseln mit dem HeimPath Pass verfügbar"),
    ).toBeVisible()
    await expect(page.getByText(/automatisch gelöscht$/).first()).toContainText(
      "9. Jan. 2027",
    )
    await expect(
      page.getByRole("button", { name: /Weiteren Vertrag analysieren/ }),
    ).toBeVisible()
    // An analysis without a stored language was written in English.
    await expect(page.getByTestId("clause-explanation-label")).toHaveText(
      "Erklärung (Englisch)",
    )
  })

  test("a German analysis is requested in German and labelled German", async ({
    page,
  }) => {
    await mockApi(
      page,
      () => ({ status: 201, json: oneClauseAnalysis("de") }),
      GERMAN_USER,
    )
    const analyse = page.waitForRequest((request) =>
      request.url().includes("/contracts/analyze-text"),
    )
    await signIn(page)
    await page.goto("/contract-explainer")

    await page.getByRole("tab", { name: "Text einfügen" }).click()
    await page.getByPlaceholder(/Text des Kaufvertrags/).fill(CONTRACT_TEXT)
    await page.getByRole("button", { name: "Text analysieren" }).click()

    const request = await analyse
    expect(request.headers()["accept-language"]).toMatch(/^de\b/)
    await expect(page.getByTestId("clause-explanation-label")).toHaveText(
      "Erklärung",
    )
    await expect(page.getByText("in verständlichem Deutsch")).toBeVisible()
  })
})
