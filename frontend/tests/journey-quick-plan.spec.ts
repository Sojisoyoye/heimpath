/**
 * Quick-plan buying journey (v3) E2E test
 *
 * The founder goal: set up a plan in under a minute and get through it in
 * 3-5 minutes. Setup takes two interactions (choose a goal, create), the
 * plan shows seven steps, and each step is one focused card.
 */

import { expect, type Page, test } from "@playwright/test"

async function createPlan(page: Page) {
  await page.goto("/journeys/new")
  await expect(
    page.getByRole("heading", { name: "Create your buying plan" }),
  ).toBeVisible()

  // Interaction 1: the only required question
  await page.getByText("Buy to live in").click()
  // Interaction 2: create the plan
  await page.getByRole("button", { name: "Create my plan" }).click()

  await page.waitForURL(/\/journeys\/[0-9a-f-]{36}/)
  await expect(
    page.getByRole("heading", { name: "My Property Journey", level: 1 }),
  ).toBeVisible()
}

test.describe("quick-plan buying journey", () => {
  test("creates a plan with two interactions and shows 7 steps", async ({
    page,
  }) => {
    await createPlan(page)

    const plan = page.getByRole("navigation", { name: "Your plan" })
    await expect(plan.getByTestId("plan-step-item")).toHaveCount(7)
    await expect(plan).toContainText("Know your total cost")
    await expect(plan).toContainText("Get the keys and register")

    await expect(page.getByTestId("plan-progress")).toContainText("Step 1 of 7")
    const card = page.getByTestId("plan-step-card")
    await expect(
      card.getByRole("heading", { name: "Know your total cost" }),
    ).toBeVisible()
    await expect(card).toContainText(/sec read/)
    await expect(
      card.getByRole("link", { name: "Calculate my total cost" }),
    ).toBeVisible()
    await expect(page.getByTestId("legal-disclaimer")).toBeVisible()
  })

  test("completing a task and Next step move through the plan", async ({
    page,
  }) => {
    await createPlan(page)

    const card = page.getByTestId("plan-step-card")
    await card.getByText("Calculate your total buying cost").click()
    await expect(page.getByTestId("plan-progress")).toContainText("1 of 7 done")

    await card.getByRole("button", { name: "Next step" }).click()
    await expect(page.getByTestId("plan-progress")).toContainText("Step 2 of 7")
    await expect(
      page
        .getByTestId("plan-step-card")
        .getByRole("heading", { name: "Get your financing ready" }),
    ).toBeVisible()

    await page
      .getByTestId("plan-step-card")
      .getByRole("button", { name: "Back", exact: true })
      .click()
    await expect(page.getByTestId("plan-progress")).toContainText("Step 1 of 7")
  })

  test("Learn more is collapsed until opened", async ({ page }) => {
    await createPlan(page)

    const toggle = page.getByRole("button", { name: "Learn more" })
    await expect(toggle).toHaveAttribute("aria-expanded", "false")
    await expect(page.getByTestId("plan-learn-more")).toHaveCount(0)

    await toggle.click()

    await expect(toggle).toHaveAttribute("aria-expanded", "true")
    await expect(page.getByTestId("plan-learn-more")).toContainText(
      "Grunderwerbsteuer",
    )
  })
})
