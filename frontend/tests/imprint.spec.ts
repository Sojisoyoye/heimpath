import { expect, test } from "@playwright/test"

// Anonymous (logged-out) access — do not use the authenticated storage state.
test.use({ storageState: { cookies: [], origins: [] } })

test("Imprint cites the DDG instead of the repealed TMG", async ({ page }) => {
  await page.goto("/imprint")

  await expect(
    page.getByRole("heading", { name: "Imprint (Impressum)" }),
  ).toBeVisible()

  const main = page.getByRole("main")
  await expect(main).toContainText("DDG")
  await expect(main).not.toContainText("TMG")
})

test("Imprint no longer links to the discontinued EU ODR platform", async ({
  page,
}) => {
  await page.goto("/imprint")

  await expect(
    page.locator('a[href*="ec.europa.eu/consumers/odr"]'),
  ).toHaveCount(0)
  await expect(page.getByRole("main")).not.toContainText(
    "ec.europa.eu/consumers/odr",
  )
})
