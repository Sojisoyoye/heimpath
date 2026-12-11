import path from "node:path"
import { fileURLToPath } from "node:url"
import { expect, test } from "@playwright/test"
import { loadEnv } from "vite"

import { AuthService, OpenAPI, UsersService } from "../src/client"
import { createPassCodes, createUser } from "./utils/privateApi"
import { randomEmail, randomPassword } from "./utils/random"
import { logInUser } from "./utils/user"

const FRONTEND_DIR = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
)
const env = loadEnv("development", FRONTEND_DIR, "VITE_")
const GERMAN_ON = env.VITE_FEATURE_GERMAN_ENABLED === "true"

// A fresh user without a pass, logged in through the UI.
test.use({ storageState: { cookies: [], origins: [] } })

test("Beta code unlocks the pass and offers the testimonial form (#320)", async ({
  page,
}) => {
  const email = randomEmail()
  const password = randomPassword()
  await createUser({ email, password })
  const [code] = await createPassCodes(1)

  await logInUser(page, email, password)
  await page.goto("/settings?tab=plan")

  const card = page.getByTestId("redeem-code-card")
  await expect(card).toBeVisible()
  await card.getByLabel("Code").fill(code.replace(/-/g, "").toLowerCase())
  await card.getByRole("button", { name: "Redeem" }).click()
  await expect(page.getByTestId("redeem-success")).toContainText(
    "Code redeemed",
  )

  // With a pass, the user can share a quote for review.
  const share = page.getByTestId("share-experience-card")
  await expect(share).toBeVisible()
  await share
    .getByLabel("Your quote")
    .fill("HeimPath showed me the Hausgeld was far too low before I signed.")
  await share.getByLabel("Name as shown").fill("Priya S.")
  await share.getByRole("checkbox").check()
  await share.getByRole("button", { name: "Send for review" }).click()
  await expect(page.getByTestId("testimonial-success")).toBeVisible()
})

test("An invalid beta code shows an error", async ({ page }) => {
  const email = randomEmail()
  const password = randomPassword()
  await createUser({ email, password })

  await logInUser(page, email, password)
  await page.goto("/settings?tab=plan")

  const card = page.getByTestId("redeem-code-card")
  await card.getByLabel("Code").fill("BETA-NOPE-NOPE")
  await card.getByRole("button", { name: "Redeem" }).click()
  await expect(page.getByTestId("redeem-error")).toHaveText(
    "This code is not valid.",
  )
})

test("The beta cards are in German for a German-speaking user", async ({
  page,
}) => {
  test.skip(!GERMAN_ON, "German UI is off in this build")
  const email = randomEmail()
  const password = randomPassword()
  await createUser({ email, password })
  const { access_token } = await AuthService.login({
    requestBody: { email, password },
  })
  OpenAPI.TOKEN = access_token
  try {
    await UsersService.updateUserMe({
      requestBody: { preferred_language: "de" },
    })
  } finally {
    OpenAPI.TOKEN = undefined
  }
  const [code] = await createPassCodes(1)

  await logInUser(page, email, password)
  await page.goto("/settings?tab=plan")

  const card = page.getByTestId("redeem-code-card")
  await expect(card).toContainText("Haben Sie einen Beta-Code?")
  await card.getByLabel("Code").fill(code)
  await card.getByRole("button", { name: "Einlösen" }).click()
  await expect(page.getByTestId("redeem-success")).toContainText(
    "Code eingelöst",
  )

  const share = page.getByTestId("share-experience-card")
  await expect(share).toContainText("Erfahrung teilen")
  await expect(share.getByLabel("Ihr Zitat")).toBeVisible()
  await expect(
    share.getByRole("button", { name: "Zur Prüfung senden" }),
  ).toBeVisible()
})
