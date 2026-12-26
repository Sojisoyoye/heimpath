import { expect, type Page, test } from "@playwright/test"

// Routes that re-fetch the real response can still be running when a test
// ends; drop them first so the closing page doesn't fail the test.
test.afterEach(async ({ page }) => {
  await page.unrouteAll({ behavior: "ignoreErrors" })
})

// Feature flags as built into the app under test (same env as the dev server).
const FLAG_ON = (name: string, defaultOn = false) => {
  const value = process.env[name]
  return value === undefined || value === "" ? defaultOn : value === "true"
}

const DESTINATIONS = [
  "Evaluations",
  "Viewing checklist",
  "Buying plan",
  "Calculators",
  "Learn",
]
const TABS = ["Evaluations", "Viewings", "Plan", "Calculators", "Learn"]

/** Main navigation landmark that is currently rendered. */
const mainNav = (page: Page) => page.getByRole("navigation", { name: "Main" })

test.describe("top bar (desktop)", () => {
  test.use({ viewport: { width: 1440, height: 900 } })

  test("shows the five destinations and marks the current one", async ({
    page,
  }) => {
    await page.goto("/dashboard")
    const nav = mainNav(page)
    await expect(nav).toHaveCount(1)
    await expect(nav.getByRole("link")).toHaveText(DESTINATIONS)
    await expect(
      nav.getByRole("link", { name: "Evaluations" }),
    ).toHaveAttribute("aria-current", "page")

    await nav.getByRole("link", { name: "Calculators" }).click()
    await expect(page).toHaveURL(/\/calculators/)
    await expect(
      nav.getByRole("link", { name: "Calculators" }),
    ).toHaveAttribute("aria-current", "page")
    await expect(
      nav.getByRole("link", { name: "Evaluations" }),
    ).not.toHaveAttribute("aria-current")

    await nav.getByRole("link", { name: "Learn" }).click()
    await expect(page).toHaveURL(/\/learn$/)
    await nav.getByRole("link", { name: "Buying plan" }).click()
    await expect(page).toHaveURL(/\/journeys/)
  })

  test("evaluate and the reading pages sit under their destination", async ({
    page,
  }) => {
    // "true" under a destination; "page" only on the destination itself.
    await page.goto("/evaluate")
    await expect(
      mainNav(page).getByRole("link", { name: "Evaluations" }),
    ).toHaveAttribute("aria-current", "true")
    await page.goto("/glossary")
    await expect(
      mainNav(page).getByRole("link", { name: "Learn" }),
    ).toHaveAttribute("aria-current", "true")
  })

  test("portfolio sits under tools, not under evaluations", async ({
    page,
  }) => {
    test.skip(!FLAG_ON("VITE_FEATURE_PORTFOLIO_ENABLED"), "portfolio is off")
    await page.goto("/portfolio")
    await expect(
      mainNav(page).getByRole("link", { name: "Evaluations" }),
    ).not.toHaveAttribute("aria-current")
    const tools = page.getByTestId("tools-menu-trigger")
    await expect(tools).toHaveAttribute("data-active", "true")
    await tools.click()
    await expect(
      page.getByRole("menuitem", { name: "Portfolio" }),
    ).toHaveAttribute("aria-current", "page")
  })

  test("search opens from the top bar and with Ctrl+K", async ({ page }) => {
    await page.goto("/dashboard")
    const header = page.getByTestId("app-top-bar")
    await header
      .getByRole("button", { name: "Search laws and articles" })
      .click()
    const dialog = page.getByRole("dialog")
    await expect(dialog).toBeVisible()
    await page.keyboard.press("Escape")
    await expect(dialog).toBeHidden()
    await page.keyboard.press("Control+k")
    await expect(page.getByRole("dialog")).toBeVisible()
  })

  test("has no sidebar, activity or notification badges", async ({ page }) => {
    await page.goto("/dashboard")
    const header = page.getByTestId("app-top-bar")
    await expect(header).toBeVisible()
    await expect(page.locator("[data-sidebar]")).toHaveCount(0)
    await expect(
      page.getByRole("button", { name: "Recent activity" }),
    ).toHaveCount(0)
    await expect(
      header.getByRole("button", { name: /notification/i }),
    ).toHaveCount(0)
    await expect(page.getByTestId("bottom-tab-bar")).toBeHidden()
    // The old sidebar shortcut (Ctrl/Cmd+B) and cookie are gone.
    await page.keyboard.press("Control+b")
    const cookies = await page.context().cookies()
    expect(cookies.some((c) => c.name === "sidebar_state")).toBe(false)
  })

  test("account menu holds settings, appearance, feedback, admin and log out", async ({
    page,
  }) => {
    await page.goto("/dashboard")
    await page.getByTestId("user-menu").click()
    const menu = page.getByRole("menu")
    for (const item of [
      "Settings",
      "Pass & billing",
      "Notifications",
      "Appearance",
      "Send feedback",
      "Admin",
      "Log out",
    ]) {
      await expect(
        menu.getByRole("menuitem", { name: item, exact: true }),
      ).toBeVisible()
    }
    await menu.getByRole("menuitem", { name: "Notifications" }).click()
    await expect(page).toHaveURL(/\/notifications$/)
  })

  test("tools menu lists only sections whose feature is on", async ({
    page,
  }) => {
    await page.goto("/dashboard")
    const trigger = page.getByTestId("tools-menu-trigger")
    test.skip((await trigger.count()) === 0, "no tool is switched on")
    await trigger.click()
    const menu = page.getByRole("menu")
    await expect(
      menu.getByRole("menuitem", { name: "Viewing checklist" }),
    ).toHaveCount(0)
    const flagged: Array<[string, string]> = [
      ["Portfolio", "VITE_FEATURE_PORTFOLIO_ENABLED"],
      ["Documents", "VITE_FEATURE_DOCUMENTS_ENABLED"],
      ["Contract explainer", "VITE_FEATURE_CONTRACT_EXPLAINER_ENABLED"],
      ["Professionals", "VITE_FEATURE_PROFESSIONALS_ENABLED"],
    ]
    for (const [name, flag] of flagged) {
      await expect(menu.getByRole("menuitem", { name })).toHaveCount(
        FLAG_ON(flag) ? 1 : 0,
      )
    }
  })

  test("pass holders see no pass status in the top bar", async ({ page }) => {
    await page.route("**/api/v1/users/me", async (route) => {
      const response = await route.fetch()
      const user = await response.json()
      await route.fulfill({
        response,
        json: {
          ...user,
          is_superuser: false,
          subscription_tier: "premium",
          pass_code: "buyer",
          pass_expires_at: "2027-12-09T12:00:00Z",
        },
      })
    })
    await page.goto("/dashboard")
    await expect(page.getByTestId("user-menu")).toBeVisible()
    await expect(page.getByText(/Pass active until/)).toHaveCount(0)
    await expect(page.getByTestId("get-pass-link")).toHaveCount(0)
  })

  test("skip link moves focus to the content", async ({ page }) => {
    await page.goto("/learn")
    // Tab only once the page has rendered, or the key press goes nowhere.
    await expect(page.getByTestId("learn-search")).toBeVisible()
    await page.keyboard.press("Tab")
    const skip = page.getByRole("link", { name: "Skip to content" })
    await expect(skip).toBeFocused()
    await page.keyboard.press("Enter")
    await expect(page.locator("#main-content")).toBeFocused()
  })

  test("footer has the legal links and feedback", async ({ page }) => {
    await page.goto("/dashboard")
    const footer = page.getByTestId("app-footer")
    await expect(footer).toContainText(`© ${new Date().getFullYear()} HeimPath`)
    for (const name of ["Imprint", "Privacy", "Terms"]) {
      await expect(footer.getByRole("link", { name })).toBeVisible()
    }
    await footer.getByRole("button", { name: "Feedback" }).click()
    await expect(
      page.getByRole("dialog", { name: "Send Feedback" }),
    ).toBeVisible()
  })
})

test.describe("bottom tabs (mobile, 393px)", () => {
  test.use({ viewport: { width: 393, height: 852 } })

  test("show five labelled tabs and a slim top bar", async ({ page }) => {
    await page.goto("/dashboard")
    const tabs = page.getByTestId("bottom-tab-bar")
    await expect(tabs).toBeVisible()
    await expect(mainNav(page)).toHaveCount(1)
    await expect(tabs.getByRole("link")).toHaveText(TABS)
    await expect(
      tabs.getByRole("link", { name: "Evaluations" }),
    ).toHaveAttribute("aria-current", "page")

    // Slim top bar: wordmark and avatar, no destinations or pass status.
    const header = page.getByTestId("app-top-bar")
    await expect(header.getByRole("link", { name: "Learn" })).toBeHidden()
    await expect(page.getByTestId("user-menu")).toBeVisible()
    await expect(
      page.getByRole("button", { name: /toggle sidebar/i }),
    ).toHaveCount(0)

    await tabs.getByRole("link", { name: "Learn" }).click()
    await expect(page).toHaveURL(/\/learn$/)
    await expect(tabs.getByRole("link", { name: "Learn" })).toHaveAttribute(
      "aria-current",
      "page",
    )
  })

  test("the shell pads by the measured tab bar height", async ({ page }) => {
    await page.goto("/dashboard")
    const bar = page.getByTestId("bottom-tab-bar")
    await expect(bar).toBeVisible()
    const { barHeight, variable, padding } = await bar.evaluate((el) => {
      const shell = document.getElementById("main-content")
        ?.parentElement as HTMLElement
      const probe = document.createElement("div")
      probe.style.height = "var(--app-tab-bar-height)"
      shell.appendChild(probe)
      const variable = probe.getBoundingClientRect().height
      probe.remove()
      return {
        barHeight: el.getBoundingClientRect().height,
        variable,
        padding: Number.parseFloat(getComputedStyle(shell).paddingBottom),
      }
    })
    expect(variable).toBeCloseTo(barHeight, 0)
    expect(padding).toBeCloseTo(barHeight, 0)
  })

  test("every former sidebar section is reachable in two taps", async ({
    page,
  }) => {
    await page.goto("/dashboard")
    await page
      .getByTestId("bottom-tab-bar")
      .getByRole("link", { name: "Viewings" })
      .click()
    await expect(page).toHaveURL(/\/viewing-checklist$/)
    await expect(
      page
        .getByTestId("bottom-tab-bar")
        .getByRole("link", { name: "Viewings" }),
    ).toHaveAttribute("aria-current", "page")

    await page
      .getByTestId("bottom-tab-bar")
      .getByRole("link", { name: "Learn" })
      .click()
    await page.getByRole("link", { name: /^Glossary/ }).click()
    await expect(page).toHaveURL(/\/glossary$/)
  })

  test("settings tabs are labelled and focus clears the tab bar", async ({
    page,
  }) => {
    // Audit P1-18: icon-only tabs on mobile need names, and a focused
    // control must not end up behind the fixed tab bar.
    await page.goto("/settings")
    for (const name of ["Profile", "Plan", "Notifications", "Security"]) {
      await expect(page.getByRole("tab", { name })).toBeVisible()
    }
    const footerLink = page.getByRole("link", { name: "Imprint" })
    await footerLink.focus()
    const barTop = await page
      .getByTestId("bottom-tab-bar")
      .evaluate((el) => el.getBoundingClientRect().top)
    const linkBottom = await footerLink.evaluate(
      (el) => el.getBoundingClientRect().bottom,
    )
    expect(linkBottom).toBeLessThanOrEqual(barTop)
  })

  test("the tools sit in the account menu on mobile", async ({ page }) => {
    test.skip(!FLAG_ON("VITE_FEATURE_PORTFOLIO_ENABLED"), "portfolio is off")
    await page.goto("/dashboard")
    await expect(page.getByTestId("tools-menu-trigger")).toBeHidden()
    await page.getByTestId("user-menu").click()
    await page.getByRole("menuitem", { name: "Portfolio" }).click()
    await expect(page).toHaveURL(/\/portfolio$/)
  })
})

test.describe("learn hub", () => {
  test("links the reading sections that are switched on", async ({ page }) => {
    await page.goto("/learn")
    await expect(
      page.getByRole("heading", { level: 1, name: "Learn" }),
    ).toBeVisible()
    const links = page.getByTestId("learn-links")
    for (const name of [
      "Laws",
      "Glossary",
      "Articles",
      "City guides",
      "Saved laws",
    ]) {
      await expect(
        links.getByRole("link", { name: new RegExp(`^${name}`) }),
      ).toBeVisible()
    }
    await expect(
      links.getByRole("link", { name: /^Mortgage guide/ }),
    ).toHaveCount(FLAG_ON("VITE_FEATURE_MORTGAGE_GUIDE_ENABLED", true) ? 1 : 0)
    await expect(
      links.getByRole("link", { name: /^Bank account guide/ }),
    ).toHaveCount(
      FLAG_ON("VITE_FEATURE_BANK_ACCOUNT_GUIDE_ENABLED", true) ? 1 : 0,
    )

    await links.getByRole("link", { name: /^Laws/ }).click()
    await expect(page).toHaveURL(/\/laws$/)
  })

  test("reading pages start their breadcrumb at Learn", async ({ page }) => {
    await page.goto("/glossary/hausgeld")
    const crumb = page.getByRole("navigation", { name: "Breadcrumb" })
    await expect(crumb.getByRole("link")).toHaveText(["Learn", "Glossary"])
    await expect(crumb.locator('[aria-current="page"]')).toHaveText("Hausgeld")

    await crumb.getByRole("link", { name: "Learn" }).click()
    await expect(page).toHaveURL(/\/learn$/)
  })

  test("search finds laws and articles", async ({ page }) => {
    await page.goto("/learn")
    await page.getByTestId("learn-search").click()
    const dialog = page.getByRole("dialog")
    await expect(dialog).toBeVisible()
    await dialog.getByRole("textbox").fill("Grunderwerbsteuer")
    await expect(dialog.getByText(/Grunderwerbsteuer/i).first()).toBeVisible()
  })
})
