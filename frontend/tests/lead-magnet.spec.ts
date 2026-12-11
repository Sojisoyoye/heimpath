import { expect, test } from "@playwright/test"

import { randomEmail } from "./utils/random"

// Public lead magnet (#315): anonymous visitors.
test.use({ storageState: { cookies: [], origins: [] } })

test("Checklist signup needs consent and confirms by email", async ({
  page,
}) => {
  await page.goto("/checklist")
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "Expat Checklist",
  )

  const offer = page.getByTestId("lead-magnet-offer")
  await offer.getByLabel("Email", { exact: true }).fill(randomEmail())
  const submit = offer.getByRole("button", { name: "Email me the checklist" })
  await expect(submit).toBeDisabled()

  await offer.getByRole("checkbox").check()
  const signup = page.waitForRequest(
    (req) => req.method() === "POST" && req.url().includes("/api/v1/leads/"),
  )
  await submit.click()
  // The emails go out in the page's language (#323).
  expect((await signup).postDataJSON()).toMatchObject({ language: "en" })
  await expect(page.getByTestId("lead-magnet-success")).toContainText(
    "Check your inbox",
  )
})

test("An invalid confirmation link explains what to do", async ({ page }) => {
  await page.goto("/checklist/confirm?token=not-a-token")
  await expect(page.getByTestId("confirm-error")).toContainText(
    "invalid or has expired",
  )
  await expect(
    page.getByRole("link", { name: "Request the checklist" }),
  ).toBeVisible()
})

// One PDF per language, built by scripts/build-checklist-pdf.mjs; the backend
// links the lead's (CHECKLIST_FILES in lead_service.py).
for (const file of [
  "heimpath-expat-buying-checklist-2026.pdf",
  "heimpath-checkliste-immobilienkauf-2026.pdf",
]) {
  test(`The checklist PDF ${file} is served`, async ({ request }) => {
    const res = await request.get(`/downloads/${file}`)
    expect(res.ok()).toBeTruthy()
    expect(res.headers()["content-type"]).toContain("pdf")
  })
}
