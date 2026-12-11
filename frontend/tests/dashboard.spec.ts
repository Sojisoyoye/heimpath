import { expect, type Page, test } from "@playwright/test"

import {
  createUser,
  createUserWithEvaluations,
  type ISeedEvaluation,
} from "./utils/privateApi"
import { randomEmail, randomPassword } from "./utils/random"
import { logInUser } from "./utils/user"

// Each test logs in as its own user.
test.use({ storageState: { cookies: [], origins: [] } })

const LEIPZIG: ISeedEvaluation = {
  name: "Leipzig-Gohlis, 2 rooms",
  purchasePrice: 189000,
  squareMeters: 62,
  stateCode: "SN",
  rentPerSqm: 9.5,
}

const DORTMUND: ISeedEvaluation = {
  name: "Dortmund-Kreuzviertel, 2 rooms",
  purchasePrice: 149000,
  squareMeters: 58,
  stateCode: "NW",
  rentPerSqm: 16,
}

const COLUMNS = [
  "Apartment",
  "Price",
  "Cash you need",
  "Per month, after tax",
  "Gross yield",
  "To check",
]

/** Log in a fresh user with saved evaluations. */
async function logInWithEvaluations(
  page: Page,
  evaluations: ISeedEvaluation[],
  paid: boolean,
) {
  const email = randomEmail()
  const password = randomPassword()
  await createUserWithEvaluations({ email, password, evaluations, paid })
  await logInUser(page, email, password)
}

/** The row of the desktop table for an apartment. */
const rowFor = (page: Page, name: string) =>
  page.getByTestId("property-row").filter({ hasText: name })

test.describe("Your properties (desktop)", () => {
  test.use({ viewport: { width: 1440, height: 900 } })

  test("lists saved evaluations in the six-column table", async ({ page }) => {
    await logInWithEvaluations(page, [LEIPZIG, DORTMUND], true)

    await expect(
      page.getByRole("heading", { level: 1, name: "Your properties" }),
    ).toBeVisible()
    await expect(page.getByTestId("dashboard-subtitle")).toHaveText(
      /^2 apartments checked\. The last one on \d{1,2} [A-Z][a-z]+\.$/,
    )

    const table = page.getByRole("table", { name: "Your properties" })
    await expect(table.getByRole("columnheader")).toHaveText(COLUMNS)
    await expect(table).toHaveCSS("font-variant-numeric", "tabular-nums")
    await expect(page.getByTestId("property-row")).toHaveCount(2)

    const leipzig = rowFor(page, LEIPZIG.name)
    await expect(leipzig).toContainText("62 m² · Saxony ·")
    await expect(leipzig).toContainText("€189,000")
    // Money without cents, a real minus sign for top-ups.
    await expect(leipzig.getByRole("cell").nth(2)).toHaveText(
      /^€\d{1,3},\d{3}$/,
    )
    await expect(leipzig.getByRole("cell").nth(3)).toHaveText(
      /^−€[\d,]+You top up$/,
    )
    await expect(leipzig.getByRole("cell").nth(4)).toHaveText(/^\d+\.\d%$/)
    await expect(leipzig.getByRole("cell").nth(5)).toHaveText(
      /^\d high risk(, \d more)?$/,
    )

    const dortmund = rowFor(page, DORTMUND.name)
    await expect(dortmund).toContainText("58 m² · NRW ·")
    await expect(dortmund.getByRole("cell").nth(3)).toHaveText(
      /^\+€[\d,]+Pays for itself$/,
    )

    // Exactly one primary action on the screen.
    await expect(page.locator("[data-primary-cta]")).toHaveCount(1)
    await expect(page.locator("[data-primary-cta]")).toHaveText(
      "Check a new apartment",
    )
  })

  test("a row opens the saved evaluation", async ({ page }) => {
    await logInWithEvaluations(page, [LEIPZIG], true)
    await rowFor(page, LEIPZIG.name).getByRole("link").click()
    await expect(page).toHaveURL(/\/evaluate\?evaluation=[0-9a-f-]{36}$/)
  })

  test("the primary action opens the evaluation", async ({ page }) => {
    await logInWithEvaluations(page, [LEIPZIG], true)
    await page.getByRole("link", { name: "Check a new apartment" }).click()
    await expect(page).toHaveURL(/\/evaluate$/)
  })

  test("without the pass only the top red flag is counted", async ({
    page,
  }) => {
    await logInWithEvaluations(page, [LEIPZIG], false)

    const cell = rowFor(page, LEIPZIG.name).getByRole("cell").nth(5)
    await expect(cell).toHaveText(
      /^1 (high risk|to check)\d+ more with the pass$/,
    )
    await expect(cell).not.toContainText(/high risk, \d more/)
    // The free figures stay: cash you need and the monthly result.
    await expect(
      rowFor(page, LEIPZIG.name).getByRole("cell").nth(2),
    ).toHaveText(/^€[\d,]+$/)
    await expect(page.getByTestId("get-pass-link")).toBeVisible()
    await expect(page.locator("[data-primary-cta]")).toHaveCount(1)
  })

  test("a new user sees one sentence and the button", async ({ page }) => {
    const email = randomEmail()
    const password = randomPassword()
    await createUser({ email, password })
    await logInUser(page, email, password)

    const empty = page.getByTestId("dashboard-empty")
    await expect(
      empty.getByRole("heading", {
        level: 1,
        name: "Check your first apartment",
      }),
    ).toBeVisible()
    // No onboarding dialog: the first evaluation is the onboarding.
    await expect(page.getByRole("dialog")).toHaveCount(0)
    await expect(
      empty.getByRole("link", { name: "Check a new apartment" }),
    ).toBeVisible()
    await expect(page.getByRole("table")).toHaveCount(0)
    await expect(empty.locator("svg")).toHaveCount(0)
    // No filler cards from the old dashboard.
    for (const text of [
      "Quick Actions",
      "Getting Started",
      "Budget",
      "Bookmarked Laws",
      "Welcome back",
    ]) {
      await expect(page.getByText(text)).toHaveCount(0)
    }
  })
})

test.describe("Your properties (mobile, 393px)", () => {
  test.use({ viewport: { width: 393, height: 852 } })

  test("rows stack with the monthly figure top right", async ({ page }) => {
    await logInWithEvaluations(page, [LEIPZIG, DORTMUND], true)

    await expect(page.getByRole("table")).toBeHidden()
    const items = page.getByTestId("property-item")
    await expect(items).toHaveCount(2)
    const leipzig = items.filter({ hasText: LEIPZIG.name })
    await expect(leipzig).toContainText(/−€[\d,]+\/mo/)
    await expect(leipzig).toContainText("€189,000")
    await expect(leipzig).toContainText(/Cash €[\d,]+/)

    const cta = page.locator("[data-primary-cta]")
    const box = await cta.boundingBox()
    expect(box?.width ?? 0).toBeGreaterThan(340)

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    )
    expect(overflow).toBe(false)
  })
})
