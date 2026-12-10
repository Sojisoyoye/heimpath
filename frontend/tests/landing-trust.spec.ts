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

// Truth pass (viral-principles audit §3.3): claims without a source must not
// appear, nor features behind a flag that is off (as in production).
const isFlagOn = (name: string) =>
  process.env[`VITE_FEATURE_${name}_ENABLED`] === "true"

const REMOVED_CLAIMS = [
  "thousands",
  "2 minutes",
  "explains yours",
  "German only",
  "Works for seller",
  "invaluable",
  "Free during beta",
  "14 cost types",
  "expert",
  "Free account",
  "Sign Up Free",
  "No credit card",
  ...(isFlagOn("CONTRACT_EXPLAINER") ? [] : ["contract explanations"]),
  ...(isFlagOn("DOCUMENTS") ? [] : ["document translation"]),
  ...(isFlagOn("PORTFOLIO") ? [] : ["portfolio management"]),
]

for (const path of ["/", "/pricing", "/login", "/signup"]) {
  test(`${path} makes none of the removed claims`, async ({ page }) => {
    await page.goto(path)
    await expect(page.getByRole("heading").first()).toBeVisible()
    // Scroll through so lazy sections render.
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))

    const text = (await page.locator("body").innerText()).toLowerCase()
    for (const claim of REMOVED_CLAIMS) {
      expect(text, claim).not.toContain(claim.toLowerCase())
    }
  })
}

test("Header CTA opens the free evaluation", async ({ page }) => {
  await page.goto("/")
  const cta = page
    .getByRole("banner")
    .getByRole("link", { name: "Check a flat for free" })
  await expect(cta).toHaveAttribute("href", "/tools/roi-calculator")
  await expect(
    page.getByRole("banner").getByRole("link", { name: "Get Started" }),
  ).toHaveCount(0)
})
