import { expect, test } from "@playwright/test"

// Public long-tail mortgage pages (#319) — anonymous visitors.
test.use({ storageState: { cookies: [], origins: [] } })

const PAGES = [
  { slug: "eu-blue-card", heading: /EU Blue Card/ },
  { slug: "110-percent-financing", heading: /110% financing/ },
]

test("Mortgages index links to both landing pages", async ({ page }) => {
  await page.goto("/mortgages")
  await expect(
    page.locator('[data-testid="mortgages-index"] a[href^="/mortgages/"]'),
  ).toHaveCount(PAGES.length)
})

for (const { slug, heading } of PAGES) {
  test(`/mortgages/${slug} renders with meta and structured data`, async ({
    page,
  }) => {
    await page.goto(`/mortgages/${slug}`)

    await expect(page.getByRole("heading", { level: 1 })).toHaveText(heading)
    await expect(page.getByTestId("mortgage-key-points")).toBeVisible()
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      "href",
      `https://heimpath.com/mortgages/${slug}`,
    )
    await expect(
      page
        .getByTestId("mortgage-landing-page")
        .getByRole("link", { name: "Mortgage calculator", exact: true }),
    ).toBeVisible()

    const types = (
      await page.locator('script[type="application/ld+json"]').allTextContents()
    ).map((b) => JSON.parse(b)["@type"])
    expect(types).toEqual(
      expect.arrayContaining(["Article", "FAQPage", "BreadcrumbList"]),
    )
  })
}

test("Unknown mortgage page shows the not-found page", async ({ page }) => {
  await page.goto("/mortgages/does-not-exist")
  await expect(page.getByTestId("not-found")).toBeVisible()
})
