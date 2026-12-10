import { expect, test } from "@playwright/test"

// Audit P2-7: sentence-case headings and plain plan names.
test("the delete account card has a sentence-case title", async ({ page }) => {
  await page.goto("/settings?tab=security")
  await expect(page.getByText("Delete account", { exact: true })).toBeVisible()
  await expect(page.getByText("delete account", { exact: true })).toHaveCount(0)
})

test("documents name the plan, not the internal tier", async ({ page }) => {
  test.skip(
    process.env.VITE_FEATURE_DOCUMENTS_ENABLED !== "true",
    "documents are off",
  )
  await page.goto("/documents")
  const limit = page.getByText(/Page limit: \d+ pages per document/)
  await expect(limit).toBeVisible()
  await expect(limit).toHaveText(/\((free account|HeimPath Pass)\)/)
  await expect(
    page.getByText(/\(premium\)|\(enterprise\)|\(free\)/),
  ).toHaveCount(0)
})
