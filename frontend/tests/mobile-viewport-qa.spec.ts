import { expect, type Page, test } from "@playwright/test"

// iPhone 16 viewport — matches the investigation script used to discover these bugs
test.use({ viewport: { width: 393, height: 852 } })

// Check every in-flow element's right edge against the viewport.
// Works even when overflow-x-hidden on a parent clips children without
// inflating scrollWidth. Skips elements inside position:fixed ancestors
// (DevTools panels, toast containers, modals) — those are UI overlays,
// not content-layout overflow. Returns a description of the first offending
// element, or null when all in-flow content fits within the viewport.
async function firstOverflow(page: Page): Promise<string | null> {
  return page.evaluate(() => {
    const w = window.innerWidth

    function hasFixedAncestor(el: Element): boolean {
      let node = el.parentElement
      while (node) {
        if (window.getComputedStyle(node).position === "fixed") return true
        node = node.parentElement
      }
      return false
    }

    for (const el of document.querySelectorAll("*")) {
      const pos = window.getComputedStyle(el).position
      if (pos === "fixed") continue // skip fixed overlays themselves
      const rect = el.getBoundingClientRect()
      if (rect.right > w + 1) {
        if (hasFixedAncestor(el)) continue // skip children of fixed overlays
        const tag = el.tagName.toLowerCase()
        const cls = [...el.classList].slice(0, 3).join(".")
        const id = el.id ? `#${el.id}` : ""
        return `<${tag}${id}${cls ? `.${cls}` : ""}> right=${Math.round(rect.right)}px > ${w}px`
      }
    }
    return null
  })
}

test.describe("Mobile viewport QA (393×852)", () => {
  test("dashboard: h1 names the page, no greeting", async ({ page }) => {
    await page.goto("/dashboard")
    await page.waitForLoadState("networkidle")

    const heading = page.locator("h1").first()
    await expect(heading).toBeVisible({ timeout: 10_000 })
    await expect(heading).toHaveText(
      /^(Your properties|Check your first apartment)$/,
    )
  })

  test("laws: h1 says 'German property law' with no horizontal overflow", async ({
    page,
  }) => {
    await page.goto("/laws")
    await page.waitForLoadState("networkidle")

    await expect(
      page.getByRole("heading", { name: "German property law" }),
    ).toBeVisible({ timeout: 10_000 })

    const offender = await firstOverflow(page)
    expect(offender, "horizontal overflow on /laws at 393 px width").toBeNull()
  })

  test("articles: h1 says 'Articles' with no horizontal overflow", async ({
    page,
  }) => {
    await page.goto("/articles")
    await page.waitForLoadState("networkidle")

    await expect(
      page.getByRole("heading", { name: "Articles", exact: true }),
    ).toBeVisible({ timeout: 10_000 })

    const offender = await firstOverflow(page)
    expect(
      offender,
      "horizontal overflow on /articles at 393 px width",
    ).toBeNull()
  })

  test("journeys/new: wizard renders with no horizontal overflow", async ({
    page,
  }) => {
    await page.goto("/journeys/new")
    await page.waitForLoadState("networkidle")

    await expect(
      page.getByRole("heading", {
        name: /^(Create your buying plan|Start your journey)$/,
      }),
    ).toBeVisible({ timeout: 10_000 })

    const offender = await firstOverflow(page)
    expect(
      offender,
      "horizontal overflow on /journeys/new at 393 px width",
    ).toBeNull()
  })

  for (const tab of ["costs", "mortgage", "eligibility", "rent-analyser"]) {
    test(`calculators?tab=${tab}: centred column, no horizontal overflow`, async ({
      page,
    }) => {
      await page.goto(`/calculators?tab=${tab}`)
      await expect(page.getByTestId("calculator-layout")).toBeVisible({
        timeout: 10_000,
      })
      await expect(page.locator("h1")).toHaveCount(1)

      const offender = await firstOverflow(page)
      expect(
        offender,
        `horizontal overflow on /calculators?tab=${tab} at 393 px width`,
      ).toBeNull()
    })
  }
})
