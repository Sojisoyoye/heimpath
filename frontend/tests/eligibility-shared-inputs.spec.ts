import { expect, type Page, test } from "@playwright/test"

/** Pick `option` in the shadcn select labelled `label`. */
async function choose(page: Page, label: string, option: string) {
  await page.getByLabel(label, { exact: true }).click()
  await page.getByRole("option", { name: option, exact: true }).click()
}

test.describe("mortgage eligibility checker (audit P1-13)", () => {
  test("asks residency and employment once for both sections", async ({
    page,
  }) => {
    await page.goto("/calculators?tab=eligibility")
    await expect(
      page.getByLabel("Residency status", { exact: true }),
    ).toHaveCount(1)
    await expect(
      page.getByLabel("Employment status", { exact: true }),
    ).toHaveCount(1)
    await expect(page.getByLabel("Nationality or residence")).toHaveCount(0)
    await expect(page.getByLabel("Employment type")).toHaveCount(0)
  })

  test("the assessment stays within the lender terms shown above", async ({
    page,
  }) => {
    await page.goto("/calculators?tab=eligibility")
    await choose(page, "Residency status", "Temporary Resident")
    await choose(page, "Employment status", "Fixed-term (Befristet)")
    await choose(
      page,
      "Intended property use",
      "Rental investment (I will rent it out)",
    )

    // Lender access: the best rental terms for a limited visa are 60% / 40%.
    const lenders = page.getByTestId("lender-access-result")
    await expect(lenders).toContainText("60%")

    await page.getByLabel("Years at current job").fill("4")
    await page.getByLabel("Monthly net income (€)").fill("5500")
    await page.getByLabel("Monthly debt payments (€)").fill("300")
    await page.getByLabel("Available down payment (€)").fill("100000")
    await choose(page, "SCHUFA rating", "Good — 709-775 pts")

    const result = page.getByTestId("assessment-result")
    // Before the fix: 83.9% LTV, €520,000 and 30% recommended down payment.
    await expect(result).not.toContainText("83.9")
    await expect(result.getByTestId("assessment-ltv")).toHaveText(
      /^60(\.0)?\s?%$/,
    )
    await expect(result.getByTestId("assessment-down-payment")).toHaveText(
      /^40(\.0)?\s?%$/,
    )
    await expect(result.getByTestId("assessment-max-loan")).toHaveText(
      /150,000/,
    )
  })
})
