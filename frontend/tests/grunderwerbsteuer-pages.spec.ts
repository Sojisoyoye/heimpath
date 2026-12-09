import { readFileSync } from "node:fs"

import { expect, test } from "@playwright/test"

import type { ITransferTaxState } from "../src/common/constants/grunderwerbsteuer"

const states: ITransferTaxState[] = JSON.parse(
  readFileSync(
    new URL("../src/common/constants/transferTaxStates.json", import.meta.url),
    "utf-8",
  ),
)

// Public SEO pages (#317) — anonymous visitors, no auth state.
test.use({ storageState: { cookies: [], origins: [] } })

test("Transfer tax index lists all 16 states with links", async ({ page }) => {
  await page.goto("/tools/grunderwerbsteuer")

  await expect(
    page.getByRole("heading", {
      level: 1,
      name: /Grunderwerbsteuer 2026: rates in all 16 German states/,
    }),
  ).toBeVisible()
  await expect(
    page.locator(
      '[data-testid="transfer-tax-index"] a[href^="/tools/grunderwerbsteuer/"]',
    ),
  ).toHaveCount(16)
})

for (const state of states) {
  test(`${state.nameEn} page shows ${state.rate}% and presets the calculator`, async ({
    page,
  }) => {
    await page.goto(`/tools/grunderwerbsteuer/${state.slug}`)

    const rate = `${state.rate.toFixed(1)}%`
    await expect(page.getByTestId("state-rate")).toHaveText(rate)
    await expect(page).toHaveTitle(
      new RegExp(`${state.nameEn} 2026: ${rate.replace(".", "\\.")}`),
    )
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      "href",
      `https://heimpath.com/tools/grunderwerbsteuer/${state.slug}`,
    )
    // The embedded calculator is preselected to this state.
    await expect(
      page.getByRole("combobox").filter({ hasText: state.name }).first(),
    ).toBeVisible()
  })
}

test("FAQ and breadcrumb structured data are present", async ({ page }) => {
  await page.goto("/tools/grunderwerbsteuer/bremen")
  await expect(page.getByTestId("state-rate")).toHaveText("5.5%")

  const blocks = await page
    .locator('script[type="application/ld+json"]')
    .allTextContents()
  const types = blocks.map((b) => JSON.parse(b)["@type"])
  expect(types).toContain("FAQPage")
  expect(types).toContain("BreadcrumbList")
  expect(blocks.join("")).toContain("5.5%")
})

test("Unknown state slug shows the not-found page", async ({ page }) => {
  await page.goto("/tools/grunderwerbsteuer/atlantis")

  await expect(page.getByTestId("state-transfer-tax-page")).toHaveCount(0)
  await expect(page.getByTestId("not-found")).toBeVisible()
})
