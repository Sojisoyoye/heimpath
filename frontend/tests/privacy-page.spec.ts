import { expect, test } from "@playwright/test"

/**
 * Privacy policy: the processors list names the email provider production
 * uses (Resend) and no alternative it does not use (audit P0-3).
 */

test.use({ storageState: { cookies: [], origins: [] } })

test("names Resend as the only email provider", async ({ page }) => {
  await page.goto("/privacy")

  const row = page.getByRole("row", { name: /Transactional emails/ })
  await expect(row.getByRole("cell").first()).toHaveText("Resend")

  const main = page.locator("main")
  await expect(main).not.toContainText("SendGrid")
  await expect(main).toContainText(
    "Some processors (Anthropic, Vercel, Stripe, Sentry and Resend) are based in the United States.",
  )
})
