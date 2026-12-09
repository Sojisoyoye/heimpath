import { expect, test } from "@playwright/test"

// Anonymous (logged-out) access — do not use the authenticated storage state.
test.use({ storageState: { cookies: [], origins: [] } })

test("Landing page shows no illustrative testimonials or unverified metrics", async ({
  page,
}) => {
  await page.goto("/")
  // Positive assertion first so the negative checks can't pass on a blank page.
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible()

  const body = page.locator("body")
  await expect(body).not.toContainText("Illustrative")
  await expect(body).not.toContainText("2.3M")
})

test("Landing page sample clause switches between German, English and risk", async ({
  page,
}) => {
  await page.goto("/")

  const section = page.locator("#sample-clause")
  await section.scrollIntoViewIfNeeded()
  await expect(section.getByText("Sample clause")).toBeVisible()

  await section.getByRole("tab", { name: "Plain English" }).click()
  await expect(
    section.getByText(/sells the property in its current/),
  ).toBeVisible()

  await section.getByRole("tab", { name: "What it means" }).click()
  await expect(section.getByText(/Baugutachter/)).toBeVisible()
})
