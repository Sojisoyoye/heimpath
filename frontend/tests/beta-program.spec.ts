import { expect, test } from "@playwright/test"

import { createPassCodes, createUser } from "./utils/privateApi"
import { randomEmail, randomPassword } from "./utils/random"
import { logInUser } from "./utils/user"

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
