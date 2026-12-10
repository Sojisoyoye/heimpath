import { expect, test } from "@playwright/test"

// Audit P1-14: for the same Berlin flat, the market rent and the rent cap
// reference must not show two different baselines without explanation.
test("market rent and rent cap use the same age-adjusted reference", async ({
  page,
}) => {
  await page.goto("/calculators?tab=rent-analyser")

  await page.locator("#re-postcode").fill("10435")
  await page.locator("#re-size").fill("78")
  await page.locator("#re-year").fill("1910")
  const market = page.getByTestId("market-rent-key-numbers")
  await expect(market).toContainText("12.70")

  await page.locator("#rc-city").click()
  await page.getByRole("option", { name: "Berlin" }).click()
  await page.locator("#rc-postcode").fill("10435")
  await page.locator("#rc-sizeSqm").fill("78")
  await page.locator("#rc-buildingYear").fill("1910")
  await page.locator("#rc-currentRent").fill("1350")
  await page.getByRole("button", { name: "Check the rent" }).click()

  const ceiling = page.getByTestId("rent-ceiling-result")
  await expect(ceiling).toContainText("12.70 €/m²")
  await expect(ceiling).not.toContainText("13.50 €/m²")
  await expect(page.getByTestId("rent-ceiling-reference-note")).toBeVisible()
})
