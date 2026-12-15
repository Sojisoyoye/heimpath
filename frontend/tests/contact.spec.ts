import { expect, test } from "@playwright/test"

// Anonymous (logged-out) access — the contact form must work without an account.
test.use({ storageState: { cookies: [], origins: [] } })

test("the imprint links to the contact form and shows no empty phone line", async ({
  page,
}) => {
  await page.goto("/imprint")

  const main = page.getByRole("main")
  await expect(main).not.toContainText("Phone:")
  await main.getByRole("link", { name: "Contact us" }).click()

  await expect(page).toHaveURL(/\/contact$/)
  await expect(page.getByRole("heading", { name: "Contact us" })).toBeVisible()
})

test("a visitor can send a message", async ({ page }) => {
  let sent: unknown = null
  await page.route("**/api/v1/contact/", async (route) => {
    sent = route.request().postDataJSON()
    await route.fulfill({ status: 202, json: { status: "received" } })
  })
  await page.goto("/contact")

  await page.getByTestId("contact-name").fill("Ada Buyer")
  await page.getByTestId("contact-email").fill("ada@example.com")
  await page
    .getByTestId("contact-message")
    .fill("I have a question about the pass.")
  await page.getByTestId("contact-submit").click()

  await expect(page.getByTestId("contact-success")).toBeVisible()
  expect(sent).toEqual({
    name: "Ada Buyer",
    email: "ada@example.com",
    message: "I have a question about the pass.",
  })
})

test("a too-short message is not sent", async ({ page }) => {
  let calls = 0
  await page.route("**/api/v1/contact/", async (route) => {
    calls += 1
    await route.fulfill({ status: 202, json: { status: "received" } })
  })
  await page.goto("/contact")

  await page.getByTestId("contact-name").fill("Ada Buyer")
  await page.getByTestId("contact-email").fill("ada@example.com")
  await page.getByTestId("contact-message").fill("Hi")
  await page.getByTestId("contact-submit").click()

  await expect(
    page.getByText("Please write at least 10 characters."),
  ).toBeVisible()
  expect(calls).toBe(0)
})

test("the footer links to the contact page", async ({ page }) => {
  await page.goto("/")

  await page
    .getByRole("contentinfo")
    .getByRole("link", { name: "Contact", exact: true })
    .click()

  await expect(page).toHaveURL(/\/contact$/)
})
