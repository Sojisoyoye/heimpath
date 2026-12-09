import { expect, test } from "@playwright/test"

// Anonymous (logged-out) access — do not use the authenticated storage state.
test.use({ storageState: { cookies: [], origins: [] } })

test("Public calculator page shows the StBerG tax disclaimer", async ({
  page,
}) => {
  await page.goto("/tools/property-cost-calculator")

  const disclaimer = page.getByTestId("legal-disclaimer")
  await expect(disclaimer).toBeVisible()
  await expect(disclaimer).toHaveAttribute("role", "note")
  await expect(disclaimer).toHaveAttribute("data-variant", "tax")
  await expect(disclaimer).toContainText("Steuerberater")
})

test("Public law detail page shows the RDG legal disclaimer", async ({
  page,
}) => {
  await page.goto("/laws")

  const firstLawLink = page.locator('a[href^="/laws/"]').first()
  await firstLawLink.waitFor()
  await firstLawLink.click()

  await expect(page).toHaveURL(/\/laws\/[^/]+$/)
  const disclaimer = page.getByTestId("legal-disclaimer")
  await expect(disclaimer).toBeVisible()
  await expect(disclaimer).toHaveAttribute("data-variant", "legal")
  await expect(disclaimer).toContainText("Rechtsanwalt")
})
