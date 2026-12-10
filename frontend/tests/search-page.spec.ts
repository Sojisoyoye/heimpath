import { expect, test } from "@playwright/test"

test.describe("search page", () => {
  test("has its own search field (audit P1-17)", async ({ page }) => {
    await page.goto("/search")
    await expect(page.getByText(/Cmd\+K|search bar/)).toHaveCount(0)
    const field = page.getByRole("searchbox", {
      name: "Search laws and articles",
    })
    await expect(field).toBeVisible()
    await field.fill("Grunderwerbsteuer")
    await field.press("Enter")
    await expect(page).toHaveURL(/\/search\?q=Grunderwerbsteuer$/)
    await expect(field).toHaveValue("Grunderwerbsteuer")
  })
})
