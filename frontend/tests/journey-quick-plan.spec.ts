/**
 * Quick-plan buying journey (v3) E2E test
 *
 * The founder goal: set up a plan in under a minute and get through it in
 * 3-5 minutes. Setup takes two interactions (choose a goal, create), the
 * plan shows seven steps, and each step is one focused card.
 */

import { expect, type Page, test } from "@playwright/test"

/**
 * Opens the buying quick start. With the rental journey flag on, the page
 * first asks buy vs rent; choosing "Buy a property" leads to the same form.
 */
async function openQuickStart(page: Page) {
  await page.goto("/journeys/new")
  const heading = page.getByRole("heading", {
    name: /^(Create your buying plan|Start your journey)$/,
  })
  await expect(heading).toBeVisible({ timeout: 10_000 })
  if ((await heading.textContent())?.trim() === "Start your journey") {
    await page.getByRole("button", { name: /Buy a property/ }).click()
    await page.getByRole("button", { name: "Next" }).click()
  }
  await expect(
    page.getByRole("button", { name: "Create my plan" }),
  ).toBeVisible()
}

async function createPlan(page: Page) {
  await openQuickStart(page)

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

    const plan = page.getByRole("list", { name: "Your plan" })
    await expect(plan.getByTestId("plan-step-item")).toHaveCount(7)
    await expect(plan).toContainText("Know your total cost")
    await expect(plan).toContainText("Get the keys and register")

    await expect(page.getByTestId("plan-progress")).toContainText("Step 1 of 7")
    const card = page.getByTestId("plan-step-card")
    await expect(
      card.getByRole("heading", { name: "Know your total cost" }),
    ).toBeVisible()
    // One h1, one primary action, no phase tabs or badges
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1)
    await expect(page.locator("main [data-primary-cta]")).toHaveCount(1)
    await expect(page.getByRole("tab")).toHaveCount(0)
    await expect(page.getByText(/Phase$/)).toHaveCount(0)
    await expect(
      page.getByText("Your personalized real estate journey"),
    ).toHaveCount(0)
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
    await expect(
      page.getByTestId("plan-progress").getByRole("progressbar"),
    ).toHaveAttribute("aria-valuenow", "1")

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
    // The region exists (aria-controls target) but stays hidden
    const region = page.getByTestId("plan-learn-more")
    await expect(region).toBeHidden()
    await expect(toggle).toHaveAttribute(
      "aria-controls",
      (await region.getAttribute("id")) ?? "",
    )

    await toggle.click()

    await expect(toggle).toHaveAttribute("aria-expanded", "true")
    await expect(region).toBeVisible()
    await expect(region).toContainText("Grunderwerbsteuer")
    // Learn more is reading only: the card keeps a single CTA
    await expect(region.getByRole("link")).toHaveCount(0)
  })

  test("Learn more has no in-app CTAs on any step", async ({ page }) => {
    await createPlan(page)
    const items = page
      .getByRole("navigation", { name: "Your plan" })
      .getByTestId("plan-step-item")
    const count = await items.count()

    for (let i = 0; i < count; i++) {
      await items.nth(i).click()
      const card = page.getByTestId("plan-step-card")
      await card.getByRole("button", { name: "Learn more" }).click()
      const region = card.getByTestId("plan-learn-more")
      await expect(region).toBeVisible()
      await expect(region.getByRole("button")).toHaveCount(0)
      // Only external reference links (e.g. step 3 search portals) are allowed
      const hrefs = await region
        .getByRole("link")
        .evaluateAll((links) => links.map((l) => l.getAttribute("href") ?? ""))
      for (const href of hrefs) {
        expect(href, `step ${i + 1} link ${href}`).toMatch(/^https?:\/\//)
      }
    }
  })

  test("budget keeps the caret when typing mid-number", async ({ page }) => {
    await openQuickStart(page)
    const budget = page.locator("#quick-start-budget")
    await budget.fill("350000")
    await expect(budget).toHaveValue("350,000")

    // Put the caret after "35" and type two digits
    await budget.evaluate((el: HTMLInputElement) => el.setSelectionRange(2, 2))
    await page.keyboard.type("12")

    await expect(budget).toHaveValue("35,120,000")
    // Caret sits right after the typed "12" (after "35,12")
    expect(
      await budget.evaluate((el: HTMLInputElement) => el.selectionStart),
    ).toBe(5)
  })

  test("state and budget personalise the total-cost step", async ({ page }) => {
    await openQuickStart(page)
    await page.getByText("Buy to live in").click()

    await page.locator("#quick-start-state").click()
    await page.getByRole("option", { name: "Sachsen", exact: true }).click()
    await page.locator("#quick-start-city").fill("Leipzig")
    const budget = page.locator("#quick-start-budget")
    await budget.fill("250000")
    await expect(budget).toHaveValue("250,000")
    await page.getByText("Cash", { exact: true }).click()

    await page.getByRole("button", { name: "Create my plan" }).click()
    await page.waitForURL(/\/journeys\/[0-9a-f-]{36}/)

    await expect(page.getByText(/Leipzig, Sachsen/)).toBeVisible()
    const card = page.getByTestId("plan-step-card")
    await expect(card).toContainText(/About .+ on top of .*250.* in Sachsen/)
    await expect(
      card.getByRole("link", { name: "Calculate my total cost" }),
    ).toHaveAttribute(
      "href",
      /purchasePrice=250000.*state=SN|state=SN.*purchasePrice=250000/,
    )

    // Cash buyers get the proof-of-funds step instead of financing
    await card.getByRole("button", { name: "Next step" }).click()
    await expect(
      page
        .getByTestId("plan-step-card")
        .getByRole("heading", { name: "Get your funds ready" }),
    ).toBeVisible()
  })

  test("step 3 CTA opens the journey's property evaluation", async ({
    page,
  }) => {
    await createPlan(page)
    const plan = page.getByRole("list", { name: "Your plan" })
    await plan.getByTestId("plan-step-item").nth(2).click()

    await expect(
      page.getByTestId("plan-step-card").getByRole("link", {
        name: /^Evaluate an apartment/,
      }),
    ).toHaveAttribute("href", /\/journeys\/[0-9a-f-]{36}\/property-evaluation$/)
  })

  test("Next step moves focus to the new step's title", async ({ page }) => {
    await createPlan(page)

    await page
      .getByTestId("plan-step-card")
      .getByRole("button", { name: "Next step" })
      .click()

    const title = page
      .getByTestId("plan-step-card")
      .getByRole("heading", { level: 2 })
    await expect(title).toHaveText("Get your financing ready")
    await expect(title).toBeFocused()
  })

  test("purpose radios can be chosen with the keyboard", async ({ page }) => {
    await openQuickStart(page)
    const submit = page.getByRole("button", { name: "Create my plan" })
    await expect(submit).toBeDisabled()
    await expect(page.getByText("Choose live in or rent out")).toBeVisible()

    const liveIn = page.getByRole("radio", { name: "Buy to live in" })
    await liveIn.focus()
    await page.keyboard.press("Space")
    await expect(liveIn).toBeChecked()

    await page.keyboard.press("ArrowRight")
    await expect(
      page.getByRole("radio", { name: "Buy to rent out" }),
    ).toBeChecked()
    await expect(submit).toBeEnabled()
  })
})

test.describe("quick-plan buying journey on mobile", () => {
  test.use({ viewport: { width: 393, height: 852 } })

  test("the open step is on the first screen and picking a step opens it", async ({
    page,
  }) => {
    await createPlan(page)

    const card = page.getByTestId("plan-step-card")
    const cardBox = await card.boundingBox()
    expect(cardBox).not.toBeNull()
    expect(cardBox?.y ?? Infinity).toBeLessThan(852)

    // Picking another step opens it in place and moves focus to its title
    await page
      .getByRole("list", { name: "Your plan" })
      .getByTestId("plan-step-item")
      .nth(4)
      .click()
    const title = page
      .getByTestId("plan-step-card")
      .getByRole("heading", { level: 2 })
    await expect(title).toHaveText("Review the contract and sign at the notary")
    await expect(title).toBeFocused()
    await expect(title).toBeInViewport()
  })
})

test.describe("finishing the buying plan", () => {
  test("the last step offers Done once every step is done", async ({
    page,
  }) => {
    await createPlan(page)
    const plan = page.getByRole("list", { name: "Your plan" })

    // Not finished yet: the last step has no way out
    await plan.getByText("Get the keys and register").click()
    await expect(page.getByTestId("plan-finish")).toHaveCount(0)
    await plan.getByText("Know your total cost").click()

    for (let step = 1; step <= 7; step++) {
      const card = page.getByTestId("plan-step-card")
      await expect(card).toBeVisible()
      const boxes = card.getByRole("checkbox")
      const count = await boxes.count()
      for (let i = 0; i < count; i++) {
        const box = boxes.nth(i)
        if ((await box.getAttribute("aria-checked")) !== "true") {
          await box.click()
          await expect(box).toHaveAttribute("aria-checked", "true")
        }
      }
      if (step < 7) {
        await card.getByRole("button", { name: "Next step" }).click()
      }
    }

    await expect(page.getByTestId("plan-complete")).toBeVisible()
    const finish = page.getByTestId("plan-finish")
    await expect(finish).toHaveText("Done")
    await finish.click()
    await page.waitForURL(/\/journeys$/)
    await expect(
      page.getByRole("heading", { name: "Your plans", level: 1 }),
    ).toBeVisible()
  })
})

test.describe("notary step links (audit P2-8)", () => {
  test("links the contract explainer and documents when they are on", async ({
    page,
  }) => {
    await createPlan(page)
    await page
      .getByRole("list", { name: "Your plan" })
      .getByText("Review the contract and sign at the notary")
      .click()
    const related = page.getByTestId("plan-step-related")
    const explainerOn =
      process.env.VITE_FEATURE_CONTRACT_EXPLAINER_ENABLED === "true"
    const documentsOn = process.env.VITE_FEATURE_DOCUMENTS_ENABLED === "true"
    await expect(
      related.getByRole("link", { name: /Explain the draft contract/ }),
    ).toHaveCount(explainerOn ? 1 : 0)
    await expect(
      related.getByRole("link", { name: /Translate the draft contract/ }),
    ).toHaveCount(documentsOn ? 1 : 0)
    if (explainerOn) {
      await related
        .getByRole("link", { name: /Explain the draft contract/ })
        .click()
      await expect(page).toHaveURL(/\/contract-explainer$/)
    }
  })
})
