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
) {
  const hits: string[] = []
  await page.route("**/api/v1/**", (route) => {
    const path = new URL(route.request().url()).pathname
    if (path.endsWith("/users/me")) return route.fulfill({ json: USER })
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
