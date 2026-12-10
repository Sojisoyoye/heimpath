/**
 * Buying-plan steps in German (task #323): the API answers in the app's
 * language (Accept-Language), so step titles and tasks follow the language
 * switch, also for a plan created before the switch.
 *
 * Runs only when VITE_FEATURE_GERMAN_ENABLED is on. Uses a fresh account, so
 * other tests sharing the superuser never see German.
 */

import path from "node:path"
import { fileURLToPath } from "node:url"
import { expect, type Page, test } from "@playwright/test"
import { loadEnv } from "vite"

import { AuthService, OpenAPI, UsersService } from "../src/client"
import { firstSuperuser, firstSuperuserPassword } from "./config"
import { randomEmail, randomPassword } from "./utils/random"
import { logInUser, openUserMenu } from "./utils/user"

const FRONTEND_DIR = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
)
const env = loadEnv("development", FRONTEND_DIR, "VITE_")
const GERMAN_ON = env.VITE_FEATURE_GERMAN_ENABLED === "true"

OpenAPI.BASE = process.env.BACKEND_URL ?? "http://localhost:8000"

test.use({ storageState: { cookies: [], origins: [] } })

/** A fresh account with paid access (superuser flag). */
async function createPaidUser(email: string, password: string) {
  const { access_token } = await AuthService.login({
    requestBody: { email: firstSuperuser, password: firstSuperuserPassword },
  })
  const previousToken = OpenAPI.TOKEN
  OpenAPI.TOKEN = access_token
  try {
    await UsersService.createUser({
      requestBody: {
        email,
        password,
        email_verified: true,
        is_superuser: true,
        full_name: "Plan Steps DE",
      },
    })
  } finally {
    OpenAPI.TOKEN = previousToken
  }
}

async function switchLanguage(page: Page, locale: "de" | "en") {
  await openUserMenu(page)
  await page.getByTestId("language-button").click()
  await page.getByTestId(`language-${locale}`).click()
  await expect(page.locator("html")).toHaveAttribute("lang", locale)
}

/** The German quick start; with the rental flag on it first asks buy vs rent. */
async function createQuickPlanInGerman(page: Page) {
  await page.goto("/journeys/new")
  const heading = page.getByRole("heading", {
    name: /^(Erstellen Sie Ihren Kaufplan|Starten Sie Ihren Weg)$/,
  })
  await expect(heading).toBeVisible({ timeout: 10_000 })
  if ((await heading.textContent())?.trim() === "Starten Sie Ihren Weg") {
    await page.getByRole("button", { name: /Immobilie kaufen/ }).click()
    await page.getByRole("button", { name: "Weiter" }).click()
  }
  await page.getByText("Kaufen und selbst wohnen").click()
  await page.getByRole("button", { name: "Meinen Plan erstellen" }).click()
  await page.waitForURL(/\/journeys\/[0-9a-f-]{36}/)
}

test.describe("buying-plan steps in German", () => {
  test.skip(!GERMAN_ON, "German version is off in this build")

  test("a quick plan shows German steps and follows the language", async ({
    page,
  }) => {
    const email = randomEmail()
    const password = randomPassword()
    await createPaidUser(email, password)
    await logInUser(page, email, password)
    await switchLanguage(page, "de")

    await createQuickPlanInGerman(page)

    const plan = page.getByRole("list", { name: "Ihr Plan" })
    await expect(plan.getByTestId("plan-step-item")).toHaveCount(7)
    await expect(plan).toContainText("Ihre Gesamtkosten ermitteln")
    await expect(plan).toContainText("Finanzierung vorbereiten")
    await expect(plan).toContainText("Wohnung finden und bewerten")
    await expect(plan).toContainText(
      "Schlüssel übernehmen und Eintragung prüfen",
    )
    const card = page.getByTestId("plan-step-card")
    await expect(card.getByRole("heading", { level: 2 })).toHaveText(
      "Ihre Gesamtkosten ermitteln",
    )
    await expect(card).toContainText(
      "Steuern und Gebühren erhöhen den Kaufpreis",
    )
    await expect(
      card.getByText("Ihre gesamten Kaufkosten berechnen"),
    ).toBeVisible()
    await expect(card).not.toContainText("Know your total cost")

    // The same plan switches back with the reader.
    await switchLanguage(page, "en")
    await expect(card.getByRole("heading", { level: 2 })).toHaveText(
      "Know your total cost",
    )
    await expect(page.getByRole("list", { name: "Your plan" })).toContainText(
      "Get the keys and register",
    )
  })
})
