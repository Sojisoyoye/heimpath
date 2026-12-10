import { expect, type Page, test } from "@playwright/test"
import { loadEnv } from "vite"

import { randomEmail, randomPassword } from "./utils/random"

/**
 * Signup bot check (Cloudflare Turnstile).
 *
 * Runs only in builds with VITE_TURNSTILE_SITE_KEY set. Cloudflare's script
 * is replaced by a stub, so the test needs no network access: the stub hands
 * the form a token, which the form sends as the X-Turnstile-Token header.
 */

const env = loadEnv("development", process.cwd(), "")
const SITE_KEY =
  process.env.VITE_TURNSTILE_SITE_KEY ?? env.VITE_TURNSTILE_SITE_KEY
const TURNSTILE_SCRIPT = /challenges\.cloudflare\.com\/turnstile\/v0\/api\.js/

const STUB = `
  window.__turnstileRenders = 0;
  window.__turnstileResets = 0;
  window.turnstile = {
    render(el, opts) {
      window.__turnstileRenders += 1;
      window.__turnstileCallback = opts.callback;
      setTimeout(() => opts.callback("stub-token-" + window.__turnstileRenders), 0);
      return "widget-1";
    },
    reset() {
      window.__turnstileResets += 1;
      setTimeout(() => window.__turnstileCallback("stub-token-reset"), 0);
    },
    remove() {},
  };
`

async function stubTurnstile(page: Page): Promise<void> {
  await page.route(TURNSTILE_SCRIPT, (route) =>
    route.fulfill({ contentType: "text/javascript", body: STUB }),
  )
}

async function fillSignup(page: Page, email: string): Promise<void> {
  const password = randomPassword()
  await page.getByTestId("full-name-input").fill("Test User")
  await page.getByTestId("email-input").fill(email)
  await page.getByTestId("password-input").fill(password)
  await page.getByTestId("confirm-password-input").fill(password)
}

test.use({ storageState: { cookies: [], origins: [] } })

test.describe("signup bot check", () => {
  test.skip(!SITE_KEY, "VITE_TURNSTILE_SITE_KEY is not set in this build")

  test("sends the Turnstile token with the signup", async ({ page }) => {
    await stubTurnstile(page)
    await page.goto("/signup")
    await fillSignup(page, randomEmail())

    const request = page.waitForRequest(/\/api\/v1\/auth\/register$/)
    await page.getByRole("button", { name: "Create account" }).click()
    expect((await request).headers()["x-turnstile-token"]).toBe("stub-token-1")
  })

  test("a refused token resets the check and says so", async ({ page }) => {
    await stubTurnstile(page)
    await page.route(/\/api\/v1\/auth\/register$/, (route) =>
      route.fulfill({
        status: 400,
        contentType: "application/json",
        body: JSON.stringify({
          detail: {
            code: "captcha_failed",
            message:
              "We could not confirm you are not a bot. Please try again.",
          },
        }),
      }),
    )
    await page.goto("/signup")
    await fillSignup(page, randomEmail())
    await page.getByRole("button", { name: "Create account" }).click()

    await expect(
      page.getByText(
        "We could not confirm you are not a bot. Please try again.",
      ),
    ).toBeVisible()
    await expect
      .poll(() =>
        page.evaluate(
          () =>
            (window as unknown as { __turnstileResets: number })
              .__turnstileResets,
        ),
      )
      .toBe(1)
  })

  test("waits for the check before sending", async ({ page }) => {
    // The script never loads, so there is no token yet.
    await page.route(TURNSTILE_SCRIPT, (route) => route.abort())
    let registerCalls = 0
    await page.route(/\/api\/v1\/auth\/register$/, (route) => {
      registerCalls += 1
      return route.abort()
    })
    await page.goto("/signup")
    await fillSignup(page, randomEmail())
    await page.getByRole("button", { name: "Create account" }).click()

    await expect(page.getByTestId("signup-captcha-message")).toBeVisible()
    expect(registerCalls).toBe(0)
  })
})
