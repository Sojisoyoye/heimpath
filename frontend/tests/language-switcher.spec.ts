/**
 * Language switcher for the German version (task #323).
 *
 * Runs only when VITE_FEATURE_GERMAN_ENABLED is on (the full CI suite turns
 * it on). Uses a fresh account, so other tests sharing the superuser never
 * see German formats.
 */

import path from "node:path"
import { fileURLToPath } from "node:url"
import { expect, type Page, test } from "@playwright/test"
import { loadEnv } from "vite"

import { createUser } from "./utils/privateApi"
import { randomEmail, randomPassword } from "./utils/random"
import { logInUser, openUserMenu } from "./utils/user"

const FRONTEND_DIR = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
)
const env = loadEnv("development", FRONTEND_DIR, "VITE_")
const GERMAN_ON = env.VITE_FEATURE_GERMAN_ENABLED === "true"

test.use({ storageState: { cookies: [], origins: [] } })

/** Pick a language with the header switch. */
async function pickLanguage(page: Page, locale: "en" | "de") {
  await expect(page.getByRole("menu")).toHaveCount(0)
  await page.getByTestId("language-switch").click()
  await page.getByTestId(`language-option-${locale}`).click()
  await expect(page.locator("html")).toHaveAttribute("lang", locale)
}

async function logInFreshUser(page: Page) {
  const email = randomEmail()
  const password = randomPassword()
  await createUser({ email, password })
  await logInUser(page, email, password)
}

async function savedLanguage(page: Page): Promise<string> {
  const res = await page.request.get("/api/v1/users/me")
  expect(res.ok()).toBe(true)
  return (await res.json()).preferred_language
}

test.describe("language switcher", () => {
  test.skip(!GERMAN_ON, "German version is off in this build")

  test("the app header switches to German and the account remembers it", async ({
    page,
  }) => {
    await logInFreshUser(page)
    await expect(page.locator("html")).toHaveAttribute("lang", "en")
    const topBar = page.getByTestId("app-top-bar")
    await expect(
      topBar.getByRole("button", { name: "Language: English" }),
    ).toBeVisible()

    await pickLanguage(page, "de")
    await expect.poll(() => savedLanguage(page)).toBe("de")
    await expect(
      topBar.getByRole("button", { name: "Sprache: Deutsch" }),
    ).toBeVisible()

    // A new device (no local choice) picks the account's language up.
    await page.evaluate(() => localStorage.removeItem("heimpath.locale"))
    await page.reload()
    await expect(page.locator("html")).toHaveAttribute("lang", "de")
    await expect(
      topBar.getByRole("link", { name: "Bewertungen", exact: true }),
    ).toBeVisible()
  })

  test("settings switch the language back to English", async ({ page }) => {
    await logInFreshUser(page)

    await page.goto("/settings")
    await page.getByTestId("language-select").click()
    await page.getByRole("option", { name: "Deutsch" }).click()
    await expect(page.locator("html")).toHaveAttribute("lang", "de")
    await expect(page.getByText("Sprache", { exact: true })).toBeVisible()

    await page.getByTestId("language-select").click()
    await page.getByRole("option", { name: "English" }).click()
    await expect(page.locator("html")).toHaveAttribute("lang", "en")
    await expect.poll(() => savedLanguage(page)).toBe("en")
  })

  test("the app shell is in German after switching", async ({ page }) => {
    await logInFreshUser(page)
    await pickLanguage(page, "de")

    const topBar = page.getByTestId("app-top-bar")
    await expect(
      topBar.getByRole("link", { name: "Bewertungen", exact: true }),
    ).toBeVisible()
    await expect(
      topBar.getByRole("link", { name: "Kaufplan", exact: true }),
    ).toBeVisible()
    await openUserMenu(page)
    await expect(page.getByRole("menuitem", { name: "Abmelden" })).toBeVisible()
  })

  test("the account menu still offers the language", async ({ page }) => {
    await logInFreshUser(page)

    await openUserMenu(page)
    await page.getByTestId("language-button").click()
    await page.getByTestId("language-de").click()

    await expect(page.locator("html")).toHaveAttribute("lang", "de")
    await expect.poll(() => savedLanguage(page)).toBe("de")
    await expect(
      page.getByRole("button", { name: "Sprache: Deutsch" }),
    ).toBeVisible()
  })

  test("the public header moves the landing page to /de and back", async ({
    page,
  }) => {
    await page.goto("/")
    const banner = page.getByRole("banner")
    await expect(
      banner.getByRole("button", { name: "Language: English" }),
    ).toBeVisible()

    await pickLanguage(page, "de")
    await expect(page).toHaveURL(/\/de$/)
    await expect(
      banner.getByRole("link", { name: "Immobilie kostenlos prüfen" }),
    ).toBeVisible()
    await expect(page.getByRole("heading", { level: 1 })).toContainText(
      "Lohnt sich die Immobilie?",
    )

    // Remembered on this device: a new visit to / lands on /de.
    await page.goto("/")
    await expect(page).toHaveURL(/\/de$/)

    await pickLanguage(page, "en")
    await expect(page).toHaveURL(/\/$/)
    await expect(
      banner.getByRole("link", { name: "Check a property for free" }),
    ).toBeVisible()
  })

  test("the login page switches language with the keyboard", async ({
    page,
  }) => {
    await page.goto("/login")
    await expect(page.getByRole("heading", { name: "Log in" })).toBeVisible()

    const trigger = page.getByRole("button", { name: "Language: English" })
    await trigger.focus()
    await page.keyboard.press("Enter")
    const german = page.getByRole("menuitemradio", { name: "Deutsch" })
    await expect(german).toHaveAttribute("lang", "de")
    await expect(
      page.getByRole("menuitemradio", { name: "English" }),
    ).toHaveAttribute("aria-checked", "true")
    await german.focus()
    await page.keyboard.press("Enter")

    await expect(page.locator("html")).toHaveAttribute("lang", "de")
    await expect(page).toHaveURL(/\/login$/)
    await expect(page.getByRole("heading", { name: "Anmelden" })).toBeVisible()
    await page.reload()
    await expect(page.getByRole("heading", { name: "Anmelden" })).toBeVisible()
  })
})

test.describe("language switch at 390px", () => {
  test.skip(!GERMAN_ON, "German version is off in this build")
  // Overlay scrollbars, as on a phone.
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true })

  /** The switch is shown and no header control passes the 16px gutter. */
  async function expectSwitchFits(page: Page) {
    await expect(page.getByTestId("language-switch")).toBeVisible()
    const overflow = await page.evaluate(() => {
      const controls = document.querySelectorAll<HTMLElement>(
        "header a, header button, [data-testid=language-switch], [data-testid=theme-button]",
      )
      const rights = [...controls]
        .filter((el) => el.offsetParent !== null)
        .map((el) => el.getBoundingClientRect().right)
      return Math.max(...rights) - (document.documentElement.clientWidth - 16)
    })
    expect(overflow).toBeLessThanOrEqual(0.5)
  }

  test("fits the landing, login and app headers", async ({ page }) => {
    for (const path of ["/", "/de", "/login"]) {
      await page.goto(path)
      await expectSwitchFits(page)
    }
    await logInFreshUser(page)
    await expectSwitchFits(page)
  })
})
