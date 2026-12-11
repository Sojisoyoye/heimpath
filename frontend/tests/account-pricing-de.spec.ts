/**
 * German account, pass and search copy (task #323): the paywall, the plan
 * tab, profile and security settings, notification settings, the search page
 * and the unsubscribe page reached from emails.
 *
 * Runs only when VITE_FEATURE_GERMAN_ENABLED is on. Uses fresh accounts, so
 * other tests sharing the superuser never see German.
 */

import path from "node:path"
import { fileURLToPath } from "node:url"
import { expect, type Page, test } from "@playwright/test"
import { loadEnv } from "vite"

import { createLapsedUserWithData, createUser } from "./utils/privateApi"
import { randomEmail, randomPassword } from "./utils/random"
import { logInUser, openUserMenu } from "./utils/user"

const FRONTEND_DIR = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
)
const env = loadEnv("development", FRONTEND_DIR, "VITE_")
const GERMAN_ON = env.VITE_FEATURE_GERMAN_ENABLED === "true"

test.use({ storageState: { cookies: [], origins: [] } })

async function switchToGerman(page: Page) {
  await openUserMenu(page)
  await page.getByTestId("language-button").click()
  await page.getByTestId("language-de").click()
  await expect(page.locator("html")).toHaveAttribute("lang", "de")
}

async function logInFreshGermanUser(page: Page) {
  const email = randomEmail()
  const password = randomPassword()
  await createUser({ email, password })
  await logInUser(page, email, password)
  await switchToGerman(page)
}

test.describe("German account and pass copy", () => {
  test.skip(!GERMAN_ON, "German version is off in this build")

  test("the paywall and the plan tab are in German", async ({ page }) => {
    await logInFreshGermanUser(page)

    await page.goto("/journeys")
    const paywall = page.getByTestId("pass-paywall")
    await expect(paywall).toContainText("Noch nicht so weit?")
    await expect(
      paywall.getByRole("link", { name: "Kostenlose Rechner ausprobieren" }),
    ).toBeVisible()

    await page.goto("/settings?tab=plan")
    await expect(page.getByTestId("plan-status")).toContainText(
      "Kein aktiver Pass",
    )
    await expect(
      page.getByRole("heading", { name: "HeimPath Pass holen" }),
    ).toBeVisible()
    await expect(
      page.getByText(/ – kein Abo, keine automatische Verlängerung\.$/),
    ).toBeVisible()
  })

  test("profile, notification and security settings are in German", async ({
    page,
  }) => {
    await logInFreshGermanUser(page)

    await page.goto("/settings")
    await expect(page.getByText("Kein Pass", { exact: true })).toBeVisible()
    await expect(page.getByText(/^Mitglied seit /)).toBeVisible()
    await expect(
      page.getByRole("button", { name: "Profilbild hochladen" }),
    ).toBeVisible()

    await page.goto("/settings?tab=notifications")
    await expect(
      page.getByText("Wählen Sie für jedes Ereignis", { exact: false }),
    ).toBeVisible()
    await expect(page.getByText("Schritt erledigt")).toBeVisible()

    await page.goto("/settings?tab=security")
    await expect(page.getByText("Ihre Daten exportieren")).toBeVisible()
    await page.getByRole("button", { name: "Mein Konto löschen" }).click()
    const dialog = page.getByRole("dialog")
    await expect(dialog).toContainText("Konto wirklich löschen?")
    await dialog.getByRole("button", { name: "Verstanden, weiter" }).click()
    await expect(dialog).toContainText("„mein konto löschen“")
  })

  test("the unlock panel shows the German pass offer", async ({ page }) => {
    const email = randomEmail()
    const password = randomPassword()
    await createLapsedUserWithData({ email, password })
    await logInUser(page, email, password)
    await switchToGerman(page)

    await page.goto("/viewing-checklist")
    const panel = page.getByTestId("pass-unlock-panel")
    await expect(panel).toContainText("Mit dem HeimPath Pass freischalten")
    await expect(panel).toContainText(/€ für \d+ Monate/)
    await expect(
      panel.getByRole("link", { name: "HeimPath Pass holen" }),
    ).toBeVisible()
  })

  test("the search page is in German", async ({ page }) => {
    await logInFreshGermanUser(page)

    await page.goto("/search")
    await expect(
      page.getByRole("heading", { name: "Suche", exact: true }),
    ).toBeVisible()
    await expect(
      page.getByText("Geben Sie oben einen Begriff ein", { exact: false }),
    ).toBeVisible()
  })
})

test.describe("German unsubscribe page", () => {
  test.skip(!GERMAN_ON, "German version is off in this build")

  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem("heimpath.locale", "de")
    })
  })

  test("confirms the unsubscribe in German", async ({ page }) => {
    await page.route("**/api/v1/notifications/unsubscribe", (route) =>
      route.fulfill({
        json: { message: "ok", notification_type: "weekly_digest" },
      }),
    )
    await page.goto("/unsubscribe?token=abc")
    await expect(
      page.getByRole("heading", { name: "Abgemeldet" }),
    ).toBeVisible()
    await expect(
      page.getByText(/Sie erhalten keine E-Mails mehr zu/),
    ).toContainText("Wöchentliche Zusammenfassung")
    await expect(
      page.getByRole("link", { name: "Zu den Einstellungen" }),
    ).toBeVisible()
  })

  test("explains an invalid link in German", async ({ page }) => {
    await page.goto("/unsubscribe?token=not-a-real-token")
    await expect(
      page.getByRole("heading", { name: "Abmeldung fehlgeschlagen" }),
    ).toBeVisible()
    await expect(
      page.getByRole("link", { name: "Zur Startseite" }),
    ).toBeVisible()
  })
})
