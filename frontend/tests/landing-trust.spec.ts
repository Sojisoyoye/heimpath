import path from "node:path"
import { fileURLToPath } from "node:url"
import { expect, test } from "@playwright/test"
import { loadEnv } from "vite"

// Read flags the way the app does: Vite env (frontend/.env* plus VITE_*
// process env), with the same "true" check as src/common/constants/features.ts.
const FRONTEND_DIR = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
)
const env = loadEnv("development", FRONTEND_DIR, "VITE_")
const isFlagOn = (name: string) =>
  env[`VITE_FEATURE_${name}_ENABLED`] === "true"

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
  test.skip(
    !isFlagOn("CONTRACT_EXPLAINER"),
    "The sample clause previews the contract explainer, which is off",
  )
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
    .getByRole("link", { name: "Check a property for free" })
  await expect(cta).toHaveAttribute("href", "/tools/roi-calculator")
  await expect(
    page.getByRole("banner").getByRole("link", { name: "Get Started" }),
  ).toHaveCount(0)
})

test("Landing page hides the sample clause while the explainer is off", async ({
  page,
}) => {
  test.skip(isFlagOn("CONTRACT_EXPLAINER"), "Contract explainer is on")
  await page.goto("/")
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible()
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
  await expect(page.locator("#sample-clause")).toHaveCount(0)
})

test("Landing CTAs all open the free evaluation", async ({ page }) => {
  await page.goto("/")
  const main = page.getByRole("main")
  await expect(main.getByRole("heading", { level: 1 })).toBeVisible()
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))

  const ctas = main.getByRole("link", { name: "Check a property for free" })
  await expect(ctas.first()).toBeVisible()
  for (const cta of await ctas.all()) {
    await expect(cta).toHaveAttribute("href", "/tools/roi-calculator")
  }
  for (const old of ["Start My Journey", "Create Your Account"]) {
    await expect(main.getByRole("link", { name: old })).toHaveCount(0)
  }
})

test.describe("landing header at 360px", () => {
  test.use({ viewport: { width: 360, height: 740 } })

  test("fits without horizontal overflow, logo links home", async ({
    page,
  }) => {
    await page.goto("/pricing")
    const banner = page.getByRole("banner")
    await expect(
      banner.getByRole("link", { name: "HeimPath" }),
    ).toHaveAttribute("href", "/")
    // The shorter CTA label below sm, so the language switch fits too.
    await expect(
      banner.getByRole("link", { name: "Check for free" }),
    ).toBeVisible()

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    )
    expect(overflow).toBeLessThanOrEqual(0)

    // Pricing, the site links and Log in move into the menu below sm.
    await banner.getByTestId("landing-mobile-menu").click()
    for (const name of [
      "Home",
      "Free tools",
      "City guides",
      "Laws",
      "Glossary",
      "Pricing",
      "Log in",
    ]) {
      await expect(page.getByRole("menuitem", { name })).toBeVisible()
    }
  })
})
