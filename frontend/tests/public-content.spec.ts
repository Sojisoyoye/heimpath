import { expect, test } from "@playwright/test"

// Anonymous (logged-out) access — do not use the authenticated storage state.
test.use({ storageState: { cookies: [], origins: [] } })

test("Anonymous user can browse the articles list", async ({ page }) => {
  await page.goto("/articles")

  await expect(page).toHaveURL("/articles")
  await expect(
    page.getByRole("heading", { name: "Articles", exact: true }),
  ).toBeVisible()
})

test("Anonymous user can view an article detail page", async ({ page }) => {
  await page.goto("/articles")

  const firstArticleLink = page.locator('a[href^="/articles/"]').first()
  await firstArticleLink.waitFor()
  await firstArticleLink.click()

  await expect(page).toHaveURL(/\/articles\/[^/]+$/)
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible()
})

test("Anonymous user can browse the glossary list", async ({ page }) => {
  await page.goto("/glossary")

  await expect(page).toHaveURL("/glossary")
  await expect(
    page.getByRole("heading", { name: "German property glossary" }),
  ).toBeVisible()
})

test("Anonymous user can view a glossary term detail page", async ({
  page,
}) => {
  await page.goto("/glossary")

  const firstTermLink = page.locator('a[href^="/glossary/"]').first()
  await firstTermLink.waitFor()
  await firstTermLink.click()

  await expect(page).toHaveURL(/\/glossary\/[^/]+$/)
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible()
})

test("Anonymous user can browse the laws list", async ({ page }) => {
  await page.goto("/laws")

  await expect(page).toHaveURL("/laws")
  await expect(
    page.getByRole("heading", { name: "German property law" }),
  ).toBeVisible()

  // The saved laws CTA is a logged-in-only feature and must not be shown.
  await expect(page.getByRole("link", { name: "Saved laws" })).not.toBeVisible()
  // "Learn" leads only logged-in users; a lone crumb is not shown.
  await expect(
    page.getByRole("navigation", { name: "Breadcrumb" }),
  ).toHaveCount(0)
})

test("Anonymous user can view a law detail page", async ({ page }) => {
  await page.goto("/laws")

  const firstLawLink = page.locator('a[href^="/laws/"]').first()
  await firstLawLink.waitFor()
  await firstLawLink.click()

  await expect(page).toHaveURL(/\/laws\/[^/]+$/)
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible()
})

test("Anonymous user is redirected to /login from /laws/bookmarks", async ({
  page,
}) => {
  await page.goto("/laws/bookmarks")
  await page.waitForURL("/login")
  await expect(page).toHaveURL("/login")
})

test("Anonymous user can open the mortgage guide without a redirect", async ({
  page,
}) => {
  await page.goto("/mortgage-guide")

  await expect(page).toHaveURL("/mortgage-guide")
  await expect(
    page.getByRole("heading", {
      level: 1,
      name: "German Mortgage Guide for Foreign Buyers",
    }),
  ).toBeVisible()
  await expect(page.getByTestId("legal-disclaimer").first()).toBeVisible()
  // Marketing shell, not the app shell, for anonymous visitors.
  await expect(page.getByRole("link", { name: "Log in" })).toBeVisible()
})

test("Anonymous user can open the bank account guide without a redirect", async ({
  page,
}) => {
  await page.goto("/bank-account-guide")

  await expect(page).toHaveURL("/bank-account-guide")
  await expect(
    page.getByRole("heading", {
      level: 1,
      name: "German Bank Account for Foreign Buyers",
    }),
  ).toBeVisible()
  await expect(page.getByTestId("legal-disclaimer").first()).toBeVisible()
  await expect(page.getByRole("link", { name: "Log in" })).toBeVisible()
})

test("Glossary deep dive shows for key terms only (#319)", async ({ page }) => {
  await page.goto("/glossary/hausgeld")
  const deepDive = page.getByTestId("glossary-deep-dive")
  await expect(deepDive).toBeVisible()
  await expect(deepDive).toContainText("Risks for buyers")
  await expect(deepDive).toContainText("Questions to ask")

  const types = (
    await page.locator('script[type="application/ld+json"]').allTextContents()
  ).map((b) => JSON.parse(b)["@type"])
  expect(types).toContain("DefinedTerm")

  await page.goto("/glossary/kaufvertrag")
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Kaufvertrag",
  )
  await expect(page.getByTestId("glossary-deep-dive")).toHaveCount(0)
})

test("Glossary term breadcrumb leads back to the glossary, not to Learn", async ({
  page,
}) => {
  await page.goto("/glossary/hausgeld")
  const crumb = page.getByRole("navigation", { name: "Breadcrumb" })
  await expect(crumb.getByRole("link", { name: "Glossary" })).toHaveAttribute(
    "href",
    "/glossary",
  )
  await expect(crumb.getByRole("link", { name: "Learn" })).toHaveCount(0)
  await expect(crumb.locator('[aria-current="page"]')).toHaveText("Hausgeld")
})
