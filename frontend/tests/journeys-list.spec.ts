/**
 * Buying plans list (/journeys): one hairline row per plan with its facts,
 * "Step 1 of 7" over a thin bar and the next step. One primary action per
 * screen; delete lives in a quiet row menu.
 */

import { expect, type Page, test } from "@playwright/test"

/** Create a plan in Niedersachsen with a budget and return its id. */
async function createPlan(page: Page): Promise<string> {
  await page.goto("/journeys/new")
  const heading = page.getByRole("heading", {
    name: /^(Create your buying plan|Start your journey)$/,
  })
  await expect(heading).toBeVisible({ timeout: 10_000 })
  if ((await heading.textContent())?.trim() === "Start your journey") {
    await page.getByRole("button", { name: /Buy a property/ }).click()
    await page.getByRole("button", { name: "Next" }).click()
  }
  await page.getByText("Buy to live in").click()
  await page.locator("#quick-start-state").click()
  await page.getByRole("option", { name: "Niedersachsen", exact: true }).click()
  await page.locator("#quick-start-budget").fill("200000")
  await page.getByRole("button", { name: "Create my plan" }).click()
  await page.waitForURL(/\/journeys\/[0-9a-f-]{36}/)
  const id = page.url().match(/journeys\/([0-9a-f-]{36})/)?.[1]
  expect(id).toBeTruthy()
  return id as string
}

function rowFor(page: Page, id: string) {
  return page
    .getByTestId("journey-card")
    .filter({ has: page.locator(`a[href$="/journeys/${id}"]`) })
}

test.describe("buying plans list", () => {
  test("shows each plan as a quiet row with one primary action", async ({
    page,
  }) => {
    const id = await createPlan(page)
    await expect(page.getByTestId("plan-meta")).toHaveText(
      "Niedersachsen · Apartment · €200,000",
    )

    await page.goto("/journeys")
    await expect(
      page.getByRole("heading", { name: "Buying plans", level: 1 }),
    ).toBeVisible()
    await expect(page.locator("main [data-primary-cta]")).toHaveCount(1)
    await expect(
      page.getByRole("link", { name: "Start a buying plan" }),
    ).toBeVisible()

    const row = rowFor(page, id)
    await expect(row).toContainText("My Property Journey")
    await expect(row).toContainText("Niedersachsen · Apartment · €200,000")
    await expect(row).toContainText("Step 1 of 7")
    await expect(row).toContainText("Next: Know your total cost")
    await expect(row.getByRole("progressbar")).toHaveAttribute(
      "aria-valuemax",
      "7",
    )
    // No badges, coloured chips or per-row buttons
    await expect(page.getByText(/Phase$/)).toHaveCount(0)
    await expect(page.getByText("Continue Journey")).toHaveCount(0)

    // The row opens the plan
    await row.getByRole("link", { name: "My Property Journey" }).click()
    await expect(page).toHaveURL(new RegExp(`/journeys/${id}$`))
    await expect(page.getByTestId("plan-step-card")).toBeVisible()
  })

  test("deletes a plan from the row menu", async ({ page }) => {
    const id = await createPlan(page)
    await page.goto("/journeys")
    const row = rowFor(page, id)
    await expect(row).toBeVisible()

    await row.getByRole("button", { name: /^Options for / }).click()
    await page.getByRole("menuitem", { name: "Delete plan" }).click()
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "Delete plan" })
      .click()

    await expect(rowFor(page, id)).toHaveCount(0)
  })
})

test.describe("buying plans list on mobile", () => {
  test.use({ viewport: { width: 393, height: 852 } })

  test("rows stack without horizontal overflow", async ({ page }) => {
    const id = await createPlan(page)
    await page.goto("/journeys")
    const row = rowFor(page, id)
    await expect(row).toBeVisible()

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    )
    expect(overflow).toBeLessThanOrEqual(0)
    const box = await row.boundingBox()
    expect(box?.width ?? 0).toBeLessThanOrEqual(393)
  })
})
