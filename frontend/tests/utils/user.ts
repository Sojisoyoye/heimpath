import { expect, type Page } from "@playwright/test"

export async function signUpNewUser(
  page: Page,
  name: string,
  email: string,
  password: string,
) {
  await page.goto("/signup")

  await page.getByTestId("full-name-input").fill(name)
  await page.getByTestId("email-input").fill(email)
  await page.getByTestId("password-input").fill(password)
  await page.getByTestId("confirm-password-input").fill(password)
  await page.getByRole("button", { name: "Create Account" }).click()
  await expect(page.getByText("Check your email")).toBeVisible()
  await page.goto("/login")
}

export async function logInUser(page: Page, email: string, password: string) {
  await page.goto("/login")

  await page.getByTestId("email-input").fill(email)
  await page.getByTestId("password-input").fill(password)
  await page.getByRole("button", { name: "Sign In" }).click()
  await page.waitForURL("/dashboard")
  await expect(page.getByTestId("app-top-bar")).toBeVisible()
}

/** Open the account menu, once any menu still closing has gone. */
export async function openUserMenu(page: Page) {
  await expect(page.getByRole("menu")).toHaveCount(0)
  await page.getByTestId("user-menu").click()
  await expect(page.getByRole("menu")).toBeVisible()
}

export async function logOutUser(page: Page) {
  await openUserMenu(page)
  await page.getByRole("menuitem", { name: "Log out" }).click()
  // Logout calls the API, then navigates to /login itself. Navigating away
  // before that can abort the request and leave the session logged in.
  await page.waitForURL("/login")
}
