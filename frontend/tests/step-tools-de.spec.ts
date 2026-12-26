/**
 * Step tools in German (task #323): the interactive parts inside plan steps
 * (task list, lease review, cover letter) follow the account's language.
 *
 * Runs only when VITE_FEATURE_GERMAN_ENABLED and the rental journey are on.
 * Uses a fresh account, so the shared superuser never sees German.
 */

import path from "node:path"
import { fileURLToPath } from "node:url"
import { expect, type Page, test } from "@playwright/test"
import { loadEnv } from "vite"

import {
  AuthService,
  JourneysService,
  OpenAPI,
  UsersService,
} from "../src/client"
import { firstSuperuser, firstSuperuserPassword } from "./config"
import { randomEmail, randomPassword } from "./utils/random"
import { logInUser } from "./utils/user"

// Routes that re-fetch the real response can still be running when a test
// ends; drop them first so the closing page doesn't fail the test.
test.afterEach(async ({ page }) => {
  await page.unrouteAll({ behavior: "ignoreErrors" })
})

const FRONTEND_DIR = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
)
const env = loadEnv("development", FRONTEND_DIR, "VITE_")
const GERMAN_ON = env.VITE_FEATURE_GERMAN_ENABLED === "true"
const RENTAL_ON = env.VITE_FEATURE_RENTAL_JOURNEY_ENABLED === "true"

OpenAPI.BASE = process.env.BACKEND_URL ?? "http://localhost:8000"

test.use({ storageState: { cookies: [], origins: [] } })

async function withToken<T>(
  email: string,
  password: string,
  run: () => Promise<T>,
): Promise<T> {
  const { access_token } = await AuthService.login({
    requestBody: { email, password },
  })
  const previous = OpenAPI.TOKEN
  OpenAPI.TOKEN = access_token
  try {
    return await run()
  } finally {
    OpenAPI.TOKEN = previous
  }
}

/** A German-speaking account with paid access and a plan in Berlin. */
async function createGermanUser(): Promise<{
  email: string
  password: string
  journeyId: string
}> {
  const email = randomEmail()
  const password = randomPassword()
  await withToken(firstSuperuser, firstSuperuserPassword, () =>
    UsersService.createUser({
      requestBody: {
        email,
        password,
        email_verified: true,
        is_superuser: true,
        full_name: "Ada Mieterin",
      },
    }),
  )
  const journey = await withToken(email, password, async () => {
    await UsersService.updateUserMe({
      requestBody: { preferred_language: "de" },
    })
    return JourneysService.createJourney({
      requestBody: {
        title: "Wohnung in Berlin",
        questionnaire: {
          property_use: "live_in",
          property_location: "BE",
          budget_euros: 400000,
        },
      },
    })
  })
  return { email, password, journeyId: journey.id }
}

type Journey = Awaited<ReturnType<typeof JourneysService.getJourney>>

/**
 * Logs in as a German account and opens its plan, with the plan's steps
 * rewritten by `reshape` (the API only creates quick plans).
 */
async function openGermanJourney(
  page: Page,
  reshape: (journey: Journey) => Journey,
) {
  const { email, password, journeyId } = await createGermanUser()
  await page.route(`**/api/v1/journeys/${journeyId}`, async (route) => {
    if (route.request().method() !== "GET") return route.continue()
    const response = await route.fetch()
    await route.fulfill({ response, json: reshape(await response.json()) })
  })
  await logInUser(page, email, password)
  await expect(page.locator("html")).toHaveAttribute("lang", "de")
  await page.goto(`/journeys/${journeyId}`)
}

test.describe("step tools in German", () => {
  test.skip(!GERMAN_ON, "German version is off in this build")

  test("goals form and market insights", async ({ page }) => {
    await openGermanJourney(page, (journey) => {
      const [firstStep] = journey.steps ?? []
      if (!firstStep) throw new Error("Seed journey has no steps")
      return {
        ...journey,
        journey_version: 2,
        current_phase: "research",
        current_step_number: 1,
        property_goals: undefined,
        market_insights: undefined,
        steps: [
          {
            ...firstStep,
            phase: "research",
            content_key: "property_goals_and_market",
            estimated_duration_days: 1,
          },
        ],
      }
    })

    const main = page.getByRole("main")
    await expect(
      main.getByText("Ihre Ziele für die Immobilie", { exact: true }),
    ).toBeVisible()
    await expect(
      main.getByText("Als Kapitalanlage vermieten", { exact: true }),
    ).toBeVisible()
    await expect(
      main.getByText("Unverzichtbare Ausstattung", { exact: true }),
    ).toBeVisible()
    await expect(
      main.getByText("Gute ÖPNV-Anbindung", { exact: true }),
    ).toBeVisible()
    await expect(
      main.getByRole("button", { name: "Speichern und weiter" }),
    ).toBeDisabled()

    await expect(
      main.getByText("Marktüberblick: Berlin", { exact: true }),
    ).toBeVisible()
    await expect(
      main.getByText("Schließen Sie zuerst Schritt 1 ab", { exact: true }),
    ).toBeVisible()
    await expect(
      main.getByText("Durchschnittspreis pro m²", { exact: true }),
    ).toBeVisible()
    await expect(
      main.getByText("Für Eigentumswohnungen", { exact: true }),
    ).toBeVisible()
    // German number formats: transfer tax, extra costs, tasks, duration
    await expect(main.getByText("6 %", { exact: true })).toBeVisible()
    await expect(
      main.getByText("Kaufnebenkosten gesamt (~11,6 %)", { exact: true }),
    ).toBeVisible()
    await expect(
      main.getByText("Tipps für Berlin", { exact: true }),
    ).toBeVisible()
    await expect(main.getByText("Aufgaben", { exact: true })).toBeVisible()
    await expect(main.getByText(/^0 von \d+$/)).toBeVisible()
    await expect(
      main.getByText("Geschätzte Dauer: 1 Tag", { exact: true }),
    ).toBeVisible()
    await expect(
      main.getByText("Define Your Property Goals", { exact: true }),
    ).toHaveCount(0)

    // Long German words must not push the page wider than a phone
    await page.setViewportSize({ width: 390, height: 844 })
    await page.screenshot({
      path: "/tmp/claude-0/s/296715704115/scratchpad/st5175/goals-de-390.png",
      fullPage: true,
    })
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    )
    expect(overflow).toBeLessThanOrEqual(0)
  })

  test("lease review and cover letter", async ({ page }) => {
    test.skip(!RENTAL_ON, "Rental journey is off in this build")
    await openGermanJourney(page, (journey) => {
      const [first, second] = journey.steps ?? []
      return {
        ...journey,
        journey_type: "rental",
        journey_version: 2,
        current_phase: "rental_contract",
        current_step_number: 1,
        steps: [
          {
            ...first,
            phase: "rental_contract",
            content_key: "rental_contract_review",
            estimated_duration_days: 5,
          },
          {
            ...second,
            step_number: 2,
            phase: "rental_contract",
            content_key: "rental_application_documents",
          },
        ],
      }
    })

    const main = page.getByRole("main")
    await expect(main.getByText("Mietvertrag hochladen")).toBeVisible()
    await expect(main.getByText("Typische Warnsignale")).toBeVisible()
    await expect(
      main.getByText("Wichtige Klauseln im Mietvertrag"),
    ).toBeVisible()
    await expect(main.getByText(/^Tipp:/).first()).toBeVisible()
    await expect(main.getByText("Geschätzte Dauer: 5 Tage")).toBeVisible()

    await main.getByRole("button", { name: "Alle aufklappen" }).click()
    await expect(main.getByText("Anschreiben für Vermieter")).toBeVisible()
    await main.getByLabel("Beruf").fill("Ingenieurin")
    await main.getByRole("button", { name: "DE", exact: true }).click()
    await main.getByRole("button", { name: "Anschreiben erstellen" }).click()
    // The letter itself stays in the language picked on the EN/DE toggle
    await expect(main.locator("textarea").last()).toHaveValue(
      /^Sehr geehrte Damen und Herren,[\s\S]*als Ingenieurin tätig/,
    )
    await expect(
      main.getByRole("button", { name: "In die Zwischenablage kopieren" }),
    ).toBeEnabled()
  })
})
