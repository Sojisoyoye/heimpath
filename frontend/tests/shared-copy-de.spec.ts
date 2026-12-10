/**
 * German shared copy (task #323): the mobile bottom tab labels fit on narrow
 * phones in both languages, and the legal disclaimer box is translated.
 *
 * Runs only when VITE_FEATURE_GERMAN_ENABLED is on. Uses a fresh account, so
 * other tests sharing the superuser never see German.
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
const CONTRACT_EXPLAINER_ON =
  env.VITE_FEATURE_CONTRACT_EXPLAINER_ENABLED === "true"

const PHONE_WIDTHS = [360, 390]

test.use({ storageState: { cookies: [], origins: [] } })

async function logInFreshUser(page: Page) {
  const email = randomEmail()
  const password = randomPassword()
  await createUser({ email, password })
  await logInUser(page, email, password)
}

async function switchToGerman(page: Page) {
  await openUserMenu(page)
  await page.getByTestId("language-button").click()
  await page.getByTestId("language-de").click()
  await expect(page.locator("html")).toHaveAttribute("lang", "de")
}

interface ILabelLayout {
  label: string
  /** Width the label's text needs, and the width it is given. */
  needed: number
  shown: number
  left: number
  right: number
  tabLeft: number
  tabRight: number
}

/** The box of every bottom tab label and of its tab. */
function labelLayout(page: Page): Promise<ILabelLayout[]> {
  return page.getByTestId("bottom-tab-bar").evaluate((bar) =>
    [...bar.querySelectorAll("li")].map((li) => {
      const label = li.querySelector("a span") as HTMLElement
      const box = label.getBoundingClientRect()
      const tab = li.getBoundingClientRect()
      return {
        label: label.textContent ?? "",
        needed: label.scrollWidth,
        shown: label.clientWidth,
        left: box.left,
        right: box.right,
        tabLeft: tab.left,
        tabRight: tab.right,
      }
    }),
  )
}

/** Every label is shown in full, inside its tab, clear of its neighbour. */
async function expectLabelsFit(page: Page) {
  for (const width of PHONE_WIDTHS) {
    await page.setViewportSize({ width, height: 800 })
    await expect(page.getByTestId("bottom-tab-bar")).toBeVisible()
    const layout = await labelLayout(page)
    expect(layout).toHaveLength(5)
    for (const [i, item] of layout.entries()) {
      const where = `"${item.label}" at ${width}px`
      expect(item.needed, `${where} is cut off`).toBeLessThanOrEqual(item.shown)
      expect(item.left, where).toBeGreaterThanOrEqual(item.tabLeft)
      expect(item.right, where).toBeLessThanOrEqual(item.tabRight)
      const next = layout[i + 1]
      if (next) {
        expect(item.right, `${where} overlaps "${next.label}"`).toBeLessThan(
          next.left,
        )
      }
    }
  }
}

test.describe("bottom tab labels on narrow phones", () => {
  test.skip(!GERMAN_ON, "German version is off in this build")

  test("no two labels overlap in English or German", async ({ page }) => {
    await logInFreshUser(page)
    await expectLabelsFit(page)

    await switchToGerman(page)
    await expectLabelsFit(page)
    await expect(
      page.getByTestId("bottom-tab-bar").getByRole("link"),
    ).toHaveText(["Bewertungen", "Besichtigung", "Plan", "Rechner", "Wissen"])
  })
})

test.describe("legal disclaimer in German", () => {
  test.skip(!GERMAN_ON, "German version is off in this build")

  test("the calculator disclaimer and the pre-upload notice are German", async ({
    page,
  }) => {
    await logInFreshUser(page)
    await switchToGerman(page)

    await page.goto("/calculators?tab=costs")
    const disclaimer = page.getByTestId("legal-disclaimer").first()
    await expect(disclaimer).toHaveAttribute(
      "aria-label",
      /keine Steuerberatung/,
    )
    await expect(disclaimer).toContainText("Hilfeleistung in Steuersachen")
    await expect(disclaimer).not.toContainText("educational")

    test.skip(!CONTRACT_EXPLAINER_ON, "Contract explainer is off")
    await page.goto("/contract-explainer")
    const notice = page.getByTestId("pre-upload-retention")
    await expect(notice).toContainText("KI-Auftragsverarbeiter (Anthropic)")
    await expect(
      notice.getByRole("link", { name: "Datenschutzerklärung" }),
    ).toBeVisible()
  })
})
