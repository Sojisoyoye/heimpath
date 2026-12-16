/**
 * Launch content slots on the landing page: founder video, social links and
 * testimonials. Each renders nothing while its source is empty, so no
 * placeholder ever shows. The video and social checks follow marketing.json,
 * so they keep passing once the founder fills it in.
 *
 * The public testimonials API is mocked; no backend is needed.
 */

import { readFileSync } from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { expect, type Page, test } from "@playwright/test"

const FRONTEND_DIR = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
)
const MARKETING = JSON.parse(
  readFileSync(
    path.join(FRONTEND_DIR, "src/common/constants/marketing.json"),
    "utf-8",
  ),
)
const HAS_VIDEO =
  MARKETING.founderVideo.src.trim() !== "" &&
  Object.values(MARKETING.founderVideo.captions).some(
    (url) => String(url).trim() !== "",
  )
const HAS_SOCIAL = ["linkedin", "youtube", "instagram", "tiktok", "x"].some(
  (network) => MARKETING.social[network].trim() !== "",
)

const TESTIMONIALS_API = /\/api\/v1\/testimonials\/?(\?.*)?$/

test.use({ storageState: { cookies: [], origins: [] } })

/** Answers GET /testimonials/ with the given status and approved items. */
async function mockTestimonials(
  page: Page,
  items: object[],
  status = 200,
): Promise<void> {
  await page.route(TESTIMONIALS_API, (route) =>
    route.fulfill({
      status,
      contentType: "application/json",
      body: JSON.stringify(
        status === 200
          ? { data: items, consent_text: "" }
          : { detail: "Server error" },
      ),
    }),
  )
}

/** Opens the landing page, scrolls through it and waits for testimonials. */
async function openLanding(page: Page): Promise<void> {
  const testimonialsLoaded = page.waitForResponse(TESTIMONIALS_API)
  await page.goto("/")
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible()
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
  await testimonialsLoaded
}

test("Empty launch content renders no video, social links or testimonials", async ({
  page,
}) => {
  const errors: string[] = []
  page.on("console", (msg) => {
    if (msg.type() !== "error") return
    // Other API calls (e.g. pass prices) fail when no backend runs; that is
    // not about launch content. Script errors always count.
    const fromOtherApi =
      msg.text().startsWith("Failed to load resource") &&
      !TESTIMONIALS_API.test(msg.location().url)
    if (!fromOtherApi) errors.push(msg.text())
  })
  page.on("pageerror", (err) => errors.push(err.message))
  await mockTestimonials(page, [])

  await openLanding(page)
  await expect(page.getByTestId("site-footer")).toBeVisible()

  if (!HAS_VIDEO) {
    await expect(page.getByTestId("founder-video")).toHaveCount(0)
    await expect(page.locator("video")).toHaveCount(0)
  }
  if (!HAS_SOCIAL) {
    await expect(page.getByTestId("social-links")).toHaveCount(0)
  }
  await expect(page.getByTestId("testimonials")).toHaveCount(0)
  await expect(
    page.getByRole("heading", { name: "What buyers say about HeimPath" }),
  ).toHaveCount(0)
  expect(errors).toEqual([])
})

test("A failing testimonials API leaves no section and no error state", async ({
  page,
}) => {
  await mockTestimonials(page, [], 500)
  await openLanding(page)

  await expect(page.getByTestId("testimonials")).toHaveCount(0)
  await expect(page.getByTestId("site-footer")).toBeVisible()
})

test("An approved testimonial appears as a card", async ({ page }) => {
  await mockTestimonials(page, [
    {
      id: "00000000-0000-4000-8000-000000000001",
      quote: "Mocked quote for the landing page test.",
      display_name: "Test Person",
      city: "Berlin",
      country: "Germany",
    },
  ])
  await openLanding(page)

  const section = page.getByTestId("testimonials")
  await section.scrollIntoViewIfNeeded()
  await expect(
    section.getByRole("heading", { name: "What buyers say about HeimPath" }),
  ).toBeVisible()
  await expect(
    section.getByText("Mocked quote for the landing page test."),
  ).toBeVisible()
  await expect(section.getByText("Test Person")).toBeVisible()
  await expect(section.getByText("Berlin, Germany")).toBeVisible()
  await expect(section.getByText("1 verified user")).toBeVisible()
})

test("Founder video, when set, loads nothing before play and does not autoplay", async ({
  page,
}) => {
  test.skip(
    !HAS_VIDEO,
    "founderVideo.src or captions are empty in marketing.json",
  )
  await mockTestimonials(page, [])
  await openLanding(page)

  const video = page.getByTestId("founder-video").locator("video")
  await expect(video).toHaveAttribute("preload", "none")
  await expect(video).not.toHaveAttribute("autoplay", /.*/)
  await expect(video).toHaveAttribute("controls", "")
})
