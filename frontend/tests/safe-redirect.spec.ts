/**
 * Login and signup redirects
 *
 * `?redirect=` only accepts same-origin paths, so a crafted link cannot send
 * someone to another site after login. Signup keeps the target through
 * email verification (the verification link cannot carry it) and passes it
 * on its "Sign in" links.
 */

import { expect, type Page, test } from "@playwright/test"

import { safeRedirectPath } from "../src/common/utils/safeRedirect"
import { firstSuperuser, firstSuperuserPassword } from "./config.ts"

test.use({ storageState: { cookies: [], origins: [] } })

async function logIn(page: Page) {
  await page.getByTestId("email-input").fill(firstSuperuser)
  await page.getByTestId("password-input").fill(firstSuperuserPassword)
  await page.getByRole("button", { name: "Sign In" }).click()
}

test.describe("safeRedirectPath", () => {
  const ACCEPTED: [string, string][] = [
    ["/evaluate", "/evaluate"],
    ["/calculators?tab=costs", "/calculators?tab=costs"],
    ["/a/../evaluate#top", "/evaluate#top"],
  ]
  const REJECTED: unknown[] = [
    "//evil.example",
    "/\\evil.example",
    "https://evil.example/evaluate",
    "javascript:alert(1)",
    "evaluate",
    "",
    undefined,
    42,
  ]

  for (const [value, expected] of ACCEPTED) {
    test(`accepts ${value}`, () => {
      expect(safeRedirectPath(value)).toBe(expected)
    })
  }
  for (const value of REJECTED) {
    test(`rejects ${String(value)}`, () => {
      expect(safeRedirectPath(value)).toBeUndefined()
    })
  }
})

test.describe("login redirect", () => {
  test("ignores an external target", async ({ page }) => {
    await page.goto("/login?redirect=//evil.example/phish")
    await logIn(page)
    await page.waitForURL("**/dashboard")
    expect(page.url()).not.toContain("evil.example")
  })

  test("follows a same-origin path", async ({ page }) => {
    await page.goto("/login?redirect=%2Fevaluate")
    await logIn(page)
    await page.waitForURL("**/evaluate")
  })

  test("uses the target kept through signup", async ({ page }) => {
    await page.goto("/login")
    await page.evaluate(() =>
      localStorage.setItem("heimpath-post-login-redirect", "/evaluate"),
    )
    await logIn(page)
    await page.waitForURL("**/evaluate")
    expect(
      await page.evaluate(() =>
        localStorage.getItem("heimpath-post-login-redirect"),
      ),
    ).toBeNull()
  })
})

test("signup passes the redirect on to sign in", async ({ page }) => {
  await page.goto("/signup?redirect=%2Fevaluate")
  await expect(page.getByRole("link", { name: "Sign in" })).toHaveAttribute(
    "href",
    "/login?redirect=%2Fevaluate",
  )
})
