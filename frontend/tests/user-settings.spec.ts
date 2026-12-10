import { expect, type Page, test } from "@playwright/test"
import { firstSuperuser, firstSuperuserPassword } from "./config.ts"
import { createUser } from "./utils/privateApi.ts"
import { randomEmail, randomPassword } from "./utils/random"
import { logInUser, logOutUser, openUserMenu } from "./utils/user"

const tabs = ["Profile", "Plan", "Security"]

test("Profile tab is active by default", async ({ page }) => {
  await page.goto("/settings")
  await expect(page.getByRole("tab", { name: "Profile" })).toHaveAttribute(
    "aria-selected",
    "true",
  )
})

test("All tabs are visible", async ({ page }) => {
  await page.goto("/settings")
  for (const tab of tabs) {
    await expect(page.getByRole("tab", { name: tab })).toBeVisible()
  }
})

test("the user menu switches tabs while on Settings", async ({ page }) => {
  await page.goto("/settings?tab=security")
  const tab = (name: string) => page.getByRole("tab", { name })
  await expect(tab("Security")).toHaveAttribute("aria-selected", "true")

  await openUserMenu(page)
  await page.getByRole("menuitem", { name: "Pass & billing" }).click()
  await expect(page).toHaveURL(/tab=plan/)
  await expect(tab("Plan")).toHaveAttribute("aria-selected", "true")

  await openUserMenu(page)
  await page.getByRole("menuitem", { name: "Settings", exact: true }).click()
  await expect(tab("Profile")).toHaveAttribute("aria-selected", "true")

  // Clicking a tab updates the URL, so back and reload keep the tab.
  await tab("Notifications").click()
  await expect(page).toHaveURL(/tab=notifications/)
  await page.reload()
  await expect(tab("Notifications")).toHaveAttribute("aria-selected", "true")
})

test.describe("Edit user profile", () => {
  test.use({ storageState: { cookies: [], origins: [] } })
  let email: string
  let password: string

  test.beforeAll(async () => {
    email = randomEmail()
    password = randomPassword()
    await createUser({ email, password })
  })

  test.beforeEach(async ({ page }) => {
    await logInUser(page, email, password)
    await page.goto("/settings")
    await page.getByRole("tab", { name: "Profile" }).click()
  })

  test("Edit user name with a valid name", async ({ page }) => {
    const updatedName = "Test User 2"

    await page.getByRole("button", { name: "Edit" }).click()
    await page.getByLabel("Full name").fill(updatedName)
    await page.getByRole("button", { name: "Save" }).click()

    await expect(page.getByText("User updated successfully")).toBeVisible()
    await expect(
      page.locator("form").getByText(updatedName, { exact: true }),
    ).toBeVisible()
  })

  test("Edit user email with an invalid email shows error", async ({
    page,
  }) => {
    await page.getByRole("button", { name: "Edit" }).click()
    await page.getByRole("textbox", { name: "Email" }).fill("")
    await page.locator("body").click()

    await expect(page.getByText("Invalid email address")).toBeVisible()
  })
})

test.describe("Edit user email", () => {
  test.use({ storageState: { cookies: [], origins: [] } })

  test("Edit user email with a valid email", async ({ page }) => {
    const email = randomEmail()
    const password = randomPassword()
    const updatedEmail = randomEmail()

    await createUser({ email, password })
    await logInUser(page, email, password)
    await page.goto("/settings")
    await page.getByRole("tab", { name: "Profile" }).click()

    await page.getByRole("button", { name: "Edit" }).click()
    await page.getByRole("textbox", { name: "Email" }).fill(updatedEmail)
    await page.getByRole("button", { name: "Save" }).click()

    await expect(page.getByText("User updated successfully")).toBeVisible()
    await expect(
      page.locator("form").getByText(updatedEmail, { exact: true }),
    ).toBeVisible()
  })
})

test.describe("Cancel edit actions", () => {
  test.use({ storageState: { cookies: [], origins: [] } })

  test("Cancel edit action restores original name", async ({ page }) => {
    const email = randomEmail()
    const password = randomPassword()
    const user = await createUser({ email, password })

    await logInUser(page, email, password)
    await page.goto("/settings")
    await page.getByRole("tab", { name: "Profile" }).click()
    await page.getByRole("button", { name: "Edit" }).click()
    await page.getByLabel("Full name").fill("Test User")
    await page.getByRole("button", { name: "Cancel" }).first().click()

    await expect(
      page.locator("form").getByText(user.full_name as string, { exact: true }),
    ).toBeVisible()
  })

  test("Cancel edit action restores original email", async ({ page }) => {
    const email = randomEmail()
    const password = randomPassword()
    await createUser({ email, password })

    await logInUser(page, email, password)
    await page.goto("/settings")
    await page.getByRole("tab", { name: "Profile" }).click()
    await page.getByRole("button", { name: "Edit" }).click()
    await page.getByRole("textbox", { name: "Email" }).fill(randomEmail())
    await page.getByRole("button", { name: "Cancel" }).first().click()

    await expect(
      page.locator("form").getByText(email, { exact: true }),
    ).toBeVisible()
  })
})

test.describe("Change password", () => {
  test.use({ storageState: { cookies: [], origins: [] } })

  test("Update password successfully", async ({ page }) => {
    const email = randomEmail()
    const password = randomPassword()
    const newPassword = randomPassword()

    await createUser({ email, password })
    await logInUser(page, email, password)

    await page.goto("/settings")
    await page.getByRole("tab", { name: "Security" }).click()
    await page.getByTestId("current-password-input").fill(password)
    await page.getByTestId("new-password-input").fill(newPassword)
    await page.getByTestId("confirm-password-input").fill(newPassword)
    await page.getByRole("button", { name: "Update Password" }).click()

    await expect(page.getByText("Password updated successfully")).toBeVisible()

    await logOutUser(page)
    await logInUser(page, email, newPassword)
  })
})

test.describe("Change password validation", () => {
  test.use({ storageState: { cookies: [], origins: [] } })
  let email: string
  let password: string

  test.beforeAll(async () => {
    email = randomEmail()
    password = randomPassword()
    await createUser({ email, password })
  })

  test.beforeEach(async ({ page }) => {
    await logInUser(page, email, password)
    await page.goto("/settings")
    await page.getByRole("tab", { name: "Security" }).click()
  })

  test("Update password with weak passwords", async ({ page }) => {
    const weakPassword = "weak"

    await page.getByTestId("current-password-input").fill(password)
    await page.getByTestId("new-password-input").fill(weakPassword)
    await page.getByTestId("confirm-password-input").fill(weakPassword)
    await page.getByRole("button", { name: "Update Password" }).click()

    await expect(
      page.getByText("Password must be at least 8 characters"),
    ).toBeVisible()
  })

  test("New password and confirmation password do not match", async ({
    page,
  }) => {
    await page.getByTestId("current-password-input").fill(password)
    await page.getByTestId("new-password-input").fill(randomPassword())
    await page.getByTestId("confirm-password-input").fill(randomPassword())
    await page.getByRole("button", { name: "Update Password" }).click()

    await expect(page.getByText("The passwords don't match")).toBeVisible()
  })

  test("Current password and new password are the same", async ({ page }) => {
    await page.getByTestId("current-password-input").fill(password)
    await page.getByTestId("new-password-input").fill(password)
    await page.getByTestId("confirm-password-input").fill(password)
    await page.getByRole("button", { name: "Update Password" }).click()

    await expect(
      page.getByText("New password cannot be the same as the current one"),
    ).toBeVisible()
  })
})

/** Open Appearance in the account menu. */
async function openAppearance(page: Page) {
  await openUserMenu(page)
  await page.getByTestId("theme-button").click()
}

test("Appearance is in the account menu", async ({ page }) => {
  await page.goto("/settings")
  await page.getByTestId("user-menu").click()
  await expect(page.getByTestId("theme-button")).toBeVisible()
})

test("User can switch between theme modes", async ({ page }) => {
  await page.goto("/settings")

  await openAppearance(page)
  await expect(page.getByTestId("dark-mode")).toBeVisible()
  await page.getByTestId("dark-mode").click()
  await expect(page.locator("html")).toHaveClass(/dark/)

  await expect(page.getByTestId("dark-mode")).not.toBeVisible()

  await openAppearance(page)
  await expect(page.getByTestId("light-mode")).toBeVisible()
  await page.getByTestId("light-mode").click()
  await expect(page.locator("html")).toHaveClass(/light/)
})

test("Selected mode is preserved across sessions", async ({ page }) => {
  await page.goto("/settings")

  // Force light mode first to have a known starting state
  await openAppearance(page)
  await expect(page.getByTestId("light-mode")).toBeVisible()
  await page.getByTestId("light-mode").click()
  await expect(page.locator("html")).toHaveClass(/light/)

  // Wait for dropdown to fully close before reopening
  await expect(page.getByTestId("light-mode")).not.toBeVisible()

  // Now switch to dark mode
  await openAppearance(page)
  await expect(page.getByTestId("dark-mode")).toBeVisible()
  await page.getByTestId("dark-mode").click()
  await expect(page.locator("html")).toHaveClass(/dark/)

  // Log out and back in — dark mode should persist
  await logOutUser(page)
  await logInUser(page, firstSuperuser, firstSuperuserPassword)

  const isDarkMode = await page.evaluate(() =>
    document.documentElement.classList.contains("dark"),
  )
  expect(isDarkMode).toBe(true)
})

test.describe("default theme", () => {
  test("is light when no theme was chosen", async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.removeItem("heimpath-theme")
      localStorage.removeItem("vite-ui-theme")
    })
    await page.goto("/settings")
    await expect(page.locator("html")).toHaveClass(/light/)
  })

  test("is light for a stored light choice from before, without saving it", async ({
    page,
  }) => {
    await page.addInitScript(() => {
      if (sessionStorage.getItem("seeded")) return
      sessionStorage.setItem("seeded", "1")
      localStorage.removeItem("heimpath-theme")
      localStorage.setItem("vite-ui-theme", "light")
    })
    await page.goto("/settings")
    await expect(page.locator("html")).toHaveClass(/light/)
    const stored = await page.evaluate(() => [
      localStorage.getItem("heimpath-theme"),
      localStorage.getItem("vite-ui-theme"),
    ])
    expect(stored).toEqual([null, null])
  })

  test("carries over a stored system choice from before", async ({ page }) => {
    await page.addInitScript(() => {
      if (sessionStorage.getItem("seeded")) return
      sessionStorage.setItem("seeded", "1")
      localStorage.removeItem("heimpath-theme")
      localStorage.setItem("vite-ui-theme", "system")
    })
    await page.emulateMedia({ colorScheme: "dark" })
    await page.goto("/settings")
    await expect(page.locator("html")).toHaveClass(/dark/)
    expect(
      await page.evaluate(() => localStorage.getItem("heimpath-theme")),
    ).toBe("system")
  })

  test("keeps an explicit dark choice from before", async ({ page }) => {
    await page.addInitScript(() => {
      // Only before the first load: the app then migrates the choice.
      if (sessionStorage.getItem("seeded")) return
      sessionStorage.setItem("seeded", "1")
      localStorage.removeItem("heimpath-theme")
      localStorage.setItem("vite-ui-theme", "dark")
    })
    await page.goto("/settings")
    await expect(page.locator("html")).toHaveClass(/dark/)
    // theme-init.js applies the saved dark theme before the app loads
    await page.reload({ waitUntil: "commit" })
    await expect(page.locator("html")).toHaveClass(/dark/)
    await page.reload()
    await expect(page.locator("html")).toHaveClass(/dark/)
    expect(
      await page.evaluate(() => localStorage.getItem("vite-ui-theme")),
    ).toBeNull()
  })
})

test("Feedback is sent from the account menu, not a floating button", async ({
  page,
}) => {
  await page.goto("/dashboard")
  await expect(page.getByRole("button", { name: "Send feedback" })).toHaveCount(
    0,
  )

  await page.getByTestId("user-menu").click()
  await page.getByTestId("send-feedback").click()
  const dialog = page.getByRole("dialog", { name: "Send Feedback" })
  await expect(dialog).toBeVisible()
  await expect(
    dialog.getByRole("button", { name: "Submit Feedback" }),
  ).toBeDisabled()
  await page.keyboard.press("Escape")
  await expect(dialog).toBeHidden()
  await expect(page.getByTestId("user-menu")).toBeFocused()
})
