import { readFileSync } from "node:fs"

import { expect, test } from "@playwright/test"

import type { ICityGuide } from "../src/common/constants/cityGuides"
import type { ITransferTaxState } from "../src/common/constants/grunderwerbsteuer"

const guides: ICityGuide[] = JSON.parse(
  readFileSync(
    new URL("../src/common/constants/cityGuides.json", import.meta.url),
    "utf-8",
  ),
)
const states: ITransferTaxState[] = JSON.parse(
  readFileSync(
    new URL("../src/common/constants/transferTaxStates.json", import.meta.url),
    "utf-8",
  ),
)

// Public SEO pages (#318) — anonymous visitors, no auth state.
test.use({ storageState: { cookies: [], origins: [] } })

test("City guides index links to every guide", async ({ page }) => {
  await page.goto("/guides")

  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "City guides",
  )
  await expect(
    page.locator('[data-testid="city-guides-index"] a[href^="/guides/"]'),
  ).toHaveCount(guides.length)
})

for (const guide of guides) {
  test(`${guide.name} guide renders with the state transfer tax`, async ({
    page,
  }) => {
    await page.goto(`/guides/${guide.slug}`)

    const state = states.find((s) => s.code === guide.stateCode)
    expect(state).toBeDefined()
    await expect(page.getByRole("heading", { level: 1 })).toContainText(
      guide.name,
    )
    await expect(page.getByTestId("city-transfer-tax")).toHaveText(
      `${state?.rate.toFixed(1)}%`,
    )
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      "href",
      `https://heimpath.com/guides/${guide.slug}`,
    )
    await expect(
      page.locator(`a[href="/tools/grunderwerbsteuer/${state?.slug}"]`),
    ).toBeVisible()
  })
}

test("City guide has Article and BreadcrumbList structured data", async ({
  page,
}) => {
  await page.goto("/guides/berlin")
  await expect(page.getByTestId("city-guide-page")).toBeVisible()

  const types = (
    await page.locator('script[type="application/ld+json"]').allTextContents()
  ).map((b) => JSON.parse(b)["@type"])
  expect(types).toContain("Article")
  expect(types).toContain("BreadcrumbList")
})

test("Unknown city shows the not-found page", async ({ page }) => {
  await page.goto("/guides/atlantis")

  await expect(page.getByTestId("not-found")).toBeVisible()
  await expect(page.getByTestId("city-guide-page")).toHaveCount(0)
})
