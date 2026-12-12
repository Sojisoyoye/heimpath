/**
 * Documents and portfolio in German (task #323), against a mocked API: every
 * /api/v1 call is answered here, the account's saved language is German and
 * a `logged_in` cookie stands in for a real session.
 *
 * Needs VITE_FEATURE_GERMAN_ENABLED plus the documents / portfolio flags.
 */

import { expect, type Page, test } from "@playwright/test"

const FLAG_ON = (name: string) => process.env[name] === "true"

test.skip(
  !FLAG_ON("VITE_FEATURE_GERMAN_ENABLED"),
  "German version is off in this build",
)
test.use({ storageState: { cookies: [], origins: [] } })

const DOCUMENT_ID = "44444444-4444-4444-8444-444444444444"
const PROPERTY_ID = "55555555-5555-4555-8555-555555555555"

const USER = {
  id: "66666666-6666-4666-8666-666666666666",
  email: "eigentuemer@example.com",
  full_name: "Test Eigentümer",
  is_active: true,
  is_superuser: false,
  email_verified: true,
  onboarding_completed: true,
  preferred_language: "de",
  subscription_tier: "free",
}

const DOCUMENT_SUMMARY = {
  id: DOCUMENT_ID,
  original_filename: "mietvertrag.pdf",
  file_size_bytes: 51200,
  page_count: 3,
  document_type: "mietvertrag",
  status: "completed",
  created_at: "2026-12-01T10:00:00Z",
  expires_at: "2027-01-01T10:00:00Z",
}

const DOCUMENT = {
  ...DOCUMENT_SUMMARY,
  error_message: null,
  share_id: null,
  journey_step_id: null,
  translation: {
    id: "77777777-7777-4777-8777-777777777777",
    document_id: DOCUMENT_ID,
    source_language: "de",
    target_language: "en",
    language: "de",
    translated_pages: [
      {
        page_number: 1,
        original_text: "Mietvertrag",
        translated_text: "Lease",
      },
      { page_number: 2, original_text: "§ 2", translated_text: "§ 2" },
      { page_number: 3, original_text: "§ 3", translated_text: "§ 3" },
    ],
    clauses_detected: [
      {
        clause_type: "deadline",
        original_text: "Die Kündigungsfrist beträgt drei Monate.",
        translated_text: "The notice period is three months.",
        page_number: 1,
        risk_level: "high",
        risk_reason: "Kurze Frist.",
        confidence_level: "high",
        confidence_score: 95,
      },
    ],
    risk_warnings: [
      {
        original_term: "Staffelmiete",
        translated_term: "Graduated rent",
        risk_level: "medium",
        explanation: "Die Miete steigt jedes Jahr.",
        page_number: 2,
      },
    ],
    kaufvertrag_analysis: null,
    type_analysis: {
      monthly_rent_eur: 1200,
      deposit_eur: 3600,
      notice_period_months: 3,
      lease_start: "2027-01-01",
      lease_end: null,
      is_unlimited: true,
      special_agreements: [],
      risk_flags: [],
      is_ai_generated: true,
    },
    glossary_links: [],
    processing_started_at: "2026-12-01T10:00:00Z",
    processing_completed_at: "2026-12-01T10:01:00Z",
    requires_manual_review: false,
    translation_confidence_score: 0.95,
  },
}

const PROPERTY = {
  id: PROPERTY_ID,
  address: "Gohliser Str. 12",
  city: "Leipzig",
  postcode: "04155",
  state_code: "SN",
  purchase_price: 645000,
  purchase_date: "2026-08-01",
  square_meters: 82,
  building_year: 1998,
  current_value_estimate: null,
  monthly_rent_target: 2050,
  tenant_name: null,
  lease_start_date: null,
  lease_end_date: null,
  monthly_hausgeld: 290,
  land_share: 20,
  is_vacant: false,
  notes: null,
  journey_id: null,
  created_at: "2026-08-01T10:00:00Z",
}

const TRANSACTION = {
  id: "88888888-8888-4888-8888-888888888888",
  property_id: PROPERTY_ID,
  type: "rent_income",
  amount: 1350,
  date: "2026-11-01",
  category: null,
  description: null,
  is_recurring: true,
  cost_category: null,
  estimated_amount: null,
  recurrence_interval: "monthly",
  last_generated_date: null,
  is_generated: false,
  created_at: "2026-11-01T10:00:00Z",
}

const MONTHS = Array.from({ length: 12 }, (_, i) => {
  const month = new Date(Date.UTC(2025, 11 + i, 1)).toISOString().slice(0, 7)
  return { month, income: 1350, expenses: 290, net_cash_flow: 1060 }
})

const ROUTES: Record<string, unknown> = {
  "/users/me": USER,
  "/documents/usage": {
    documents_used: 1,
    page_limit: 10,
    subscription_tier: "free",
  },
  "/documents/": {
    data: [DOCUMENT_SUMMARY],
    total: 1,
    page: 1,
    page_size: 12,
  },
  [`/documents/${DOCUMENT_ID}`]: DOCUMENT,
  "/portfolio/summary": {
    total_properties: 1,
    total_purchase_value: 645000,
    total_current_value: 645000,
    total_income: 4050,
    total_expenses: 870,
    net_cash_flow: 3180,
    vacancy_rate: 0,
    average_gross_yield: 2.51,
  },
  "/portfolio/performance": { months: MONTHS, has_data: true },
  "/portfolio/properties": { data: [PROPERTY], count: 1 },
  [`/portfolio/properties/${PROPERTY_ID}`]: PROPERTY,
  [`/portfolio/properties/${PROPERTY_ID}/tax-summary`]: {
    year: 2025,
    property_id: PROPERTY_ID,
    gross_rent_income: 4050,
    other_income: 0,
    total_werbungskosten: 3000,
    afa_deduction: 2000,
    afa_rate_percent: 2,
    building_value: 516000,
    land_share_percent: 20,
    net_taxable_income: 1050,
    line_items: [],
  },
  [`/portfolio/properties/${PROPERTY_ID}/transactions`]: {
    data: [TRANSACTION],
    count: 1,
  },
}

async function openInGerman(
  page: Page,
  baseURL: string | undefined,
  path: string,
) {
  await page
    .context()
    .addCookies([
      { name: "logged_in", value: "1", url: baseURL ?? "http://localhost" },
    ])
  await page.route("**/api/v1/**", (route) => {
    const url = new URL(route.request().url())
    const apiPath = url.pathname.replace(/^.*\/api\/v1/, "")
    if (apiPath in ROUTES) return route.fulfill({ json: ROUTES[apiPath] })
    if (route.request().method() === "GET") {
      return route.fulfill({ json: { data: [], count: 0 } })
    }
    return route.fulfill({ json: {} })
  })
  await page.goto(path)
  await expect(page.locator("html")).toHaveAttribute("lang", "de")
}

test.describe("documents in German", () => {
  test.skip(
    !FLAG_ON("VITE_FEATURE_DOCUMENTS_ENABLED"),
    "Documents are off in this build",
  )

  test("the documents page and its list", async ({ page, baseURL }) => {
    await openInGerman(page, baseURL, "/documents")

    await expect(
      page.getByRole("heading", { name: "Dokumentübersetzung" }),
    ).toBeVisible()
    await expect(page.getByText("Was Sie hochladen können")).toBeVisible()
    await expect(
      page.getByText("Seitenlimit: 10 Seiten pro Dokument (kostenloses Konto)"),
    ).toBeVisible()
    await expect(
      page.getByText(/etwa \d+ Tage nach dem Hochladen automatisch gelöscht/),
    ).toBeVisible()
    await expect(page.getByText("Abgeschlossen")).toBeVisible()
    await expect(page.getByText("3 Seiten", { exact: true })).toBeVisible()
    await expect(page.getByText("Mietvertrag").first()).toBeVisible()
    await expect(page).toHaveTitle("Dokumente - HeimPath")
  })

  test("the document detail tabs", async ({ page, baseURL }) => {
    await openInGerman(page, baseURL, `/documents/${DOCUMENT_ID}`)

    await expect(page.getByText("Übersetzung abgeschlossen")).toBeVisible()
    await expect(page.getByText("3 Seiten übersetzt")).toBeVisible()
    await expect(page.getByText("Seite 1 von 3")).toBeVisible()
    await expect(page.getByText("Original (Deutsch)")).toBeVisible()

    await page.getByRole("tab", { name: "Klauseln (1)" }).click()
    await expect(page.getByText(/^Frist/)).toBeVisible()
    await expect(page.getByText("Seite 1", { exact: true })).toBeVisible()
    await expect(page.getByText("hohes Risiko")).toBeVisible()
    await expect(
      page.getByText(/1 Klausel mit hohem Risiko gefunden/),
    ).toBeVisible()

    await page.getByRole("tab", { name: "Warnhinweise (1)" }).click()
    await expect(page.getByText("Mittleres Risiko")).toBeVisible()

    await page.getByRole("tab", { name: "KI-Analyse" }).click()
    await expect(page.getByText("Wichtige Vertragsdaten")).toBeVisible()
    await expect(page.getByText("1.200 €")).toBeVisible()
    await expect(page.getByText("3 Monate")).toBeVisible()
    await expect(page.getByText("Unbefristet")).toBeVisible()
  })
})

test.describe("portfolio in German", () => {
  test.skip(
    !FLAG_ON("VITE_FEATURE_PORTFOLIO_ENABLED"),
    "Portfolio is hidden in this build",
  )

  test("the overview", async ({ page, baseURL }) => {
    await openInGerman(page, baseURL, "/portfolio")

    await expect(page.getByText("Meine Immobilien")).toBeVisible()
    await expect(page.getByText("1 Immobilie", { exact: true })).toBeVisible()
    const yieldCard = page.getByTestId("kpi-average-gross-yield")
    await expect(yieldCard).toContainText("Ø Bruttomietrendite (pro Jahr)")
    await expect(yieldCard).toContainText("2,5 %")
    await expect(page.getByText("Entwicklung (12 Monate)")).toBeVisible()
    await expect(page.getByText("Vermietet", { exact: true })).toBeVisible()
  })

  test("the property detail on a phone", async ({ page, baseURL }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await openInGerman(page, baseURL, `/portfolio/${PROPERTY_ID}`)

    await expect(page.getByText("Zurück zum Portfolio")).toBeVisible()
    await expect(
      page.getByRole("tab", { name: "Übersicht", exact: true }),
    ).toBeVisible()
    const card = page.getByTestId("transaction-card")
    await expect(card).toContainText("Mieteinnahme")
    await expect(card).toContainText("Monatlich")
    await expect(card).toContainText("+1.350,00 €")
    await expect(
      card.getByRole("button", { name: "Buchung löschen" }),
    ).toBeVisible()

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    )
    expect(overflow).toBeLessThanOrEqual(0)

    await page.getByRole("tab", { name: "Steuerübersicht" }).click()
    await expect(page.getByText("Steuerjahr:")).toBeVisible()
    await expect(page.getByTestId("anlage-v-info")).toContainText(
      "Die AfA wird mit 2 % auf den Gebäudewert von 516.000 € berechnet",
    )
    // The print-only footer carries the German RDG/StBerG disclaimer.
    await expect(page.getByTestId("print-footer")).toContainText(
      "Nur allgemeine Informationen, keine Rechtsdienstleistung (RDG)",
    )
  })
})
