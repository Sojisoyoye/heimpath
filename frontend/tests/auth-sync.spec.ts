import { expect, test } from "@playwright/test"
import { createUser } from "./utils/privateApi.ts"
import { randomEmail, randomPassword } from "./utils/random"
import { logInUser, logOutUser } from "./utils/user"

test.use({ storageState: { cookies: [], origins: [] } })

test("logging out in one tab signs out the other tabs too", async ({
  context,
  page,
}) => {
  const email = randomEmail()
  const password = randomPassword()
  await createUser({ email, password })
  await logInUser(page, email, password)

  const otherTab = await context.newPage()
  await otherTab.goto("/dashboard")
  await expect(otherTab.getByTestId("app-top-bar")).toBeVisible()

  await logOutUser(page)

  await expect(otherTab).toHaveURL(/\/login$/)
  // The tab that logged out stays on its own /login navigation (no reload
  // of its own broadcast), so the next login there is not interrupted.
  await logInUser(page, email, password)
})
