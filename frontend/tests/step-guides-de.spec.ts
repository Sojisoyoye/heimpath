/**
 * Step guides in German (task #323): the "Learn more" guides and the related
 * links of a buying-plan step follow the account's language.
 *
 * Runs only when VITE_FEATURE_GERMAN_ENABLED is on. Uses a fresh account, so
 * other tests sharing the superuser never see German.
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
import { logInUser, openUserMenu } from "./utils/user"

const FRONTEND_DIR = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
)
const env = loadEnv("development", FRONTEND_DIR, "VITE_")
const GERMAN_ON = env.VITE_FEATURE_GERMAN_ENABLED === "true"
const EXPLAINER_ON = env.VITE_FEATURE_CONTRACT_EXPLAINER_ENABLED === "true"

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
  const previousToken = OpenAPI.TOKEN
  OpenAPI.TOKEN = access_token
  try {
    return await run()
  } finally {
    OpenAPI.TOKEN = previousToken
  }
}

/** A fresh account with paid access (superuser flag) and a mortgage plan. */
async function createUserWithPlan(email: string, password: string) {
  await withToken(firstSuperuser, firstSuperuserPassword, () =>
    UsersService.createUser({
      requestBody: {
        email,
        password,
        email_verified: true,
        is_superuser: true,
        full_name: "Step Guides DE",
      },
    }),
  )
  return withToken(email, password, () =>
    JourneysService.createJourney({
      requestBody: {
        title: "Wohnung in Leipzig",
        questionnaire: { property_use: "live_in", budget_euros: 250000 },
      },
    }),
  )
}

async function switchToGerman(page: Page) {
  await openUserMenu(page)
  await page.getByTestId("language-button").click()
  await page.getByTestId("language-de").click()
  await expect(page.locator("html")).toHaveAttribute("lang", "de")
}

async function openStepGuide(page: Page, stepTitle: string) {
  await page.getByTestId("plan-step-item").getByText(stepTitle).click()
  const card = page.getByTestId("plan-step-card")
  await expect(card.getByRole("heading", { level: 2 })).toHaveText(stepTitle)
  await card.getByRole("button", { name: "Mehr erfahren" }).click()
  return card
}

test.describe("step guides in German", () => {
  test.skip(!GERMAN_ON, "German version is off in this build")

  test("notary and financing guides are in German", async ({ page }) => {
    const email = randomEmail()
    const password = randomPassword()
    const journey = await createUserWithPlan(email, password)
    await logInUser(page, email, password)
    await switchToGerman(page)
    await page.goto(`/journeys/${journey.id}`)

    const notary = await openStepGuide(
      page,
      "Vertrag prüfen und beim Notar unterschreiben",
    )
    if (EXPLAINER_ON) {
      await expect(
        notary.getByTestId("plan-step-related").getByRole("link", {
          name: "Kaufvertragsentwurf verständlich erklären lassen",
        }),
      ).toBeVisible()
    }
    const region = notary.getByTestId("plan-learn-more")
    for (const heading of [
      "Kaufvertragsentwurf prüfen",
      "Von der Bestätigung zum verbindlichen Angebot",
      "Beim Notartermin",
    ]) {
      await expect(region.getByRole("heading", { name: heading })).toBeVisible()
    }
    await expect(region.getByText("Die Rolle des Notars")).toBeVisible()

    const financing = await openStepGuide(page, "Finanzierung vorbereiten")
    const tabs = financing.getByTestId("plan-learn-more").getByRole("tab")
    await expect(tabs).toHaveText(["1. Finanzen", "2. Zusage", "3. Vergleich"])
    await expect(
      financing.getByRole("heading", { name: "Finanzen prüfen" }),
    ).toBeVisible()
  })
})
