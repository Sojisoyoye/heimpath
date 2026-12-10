/**
 * Affiliate partner cards in calculator results (task #314).
 *
 * The card only renders when VITE_FEATURE_PARTNER_CTAS is on and a partner is
 * listed in VITE_PARTNERS_ENABLED. CI turns both on for the full suite
 * (hypofriend); the shipped build keeps them off.
 */

import path from "node:path"
import { fileURLToPath } from "node:url"
import { expect, test } from "@playwright/test"
import { loadEnv } from "vite"

import { ANALYTICS_AFFILIATE_PARTNERS } from "../src/common/constants/analyticsEvents"
import {
  buildPartnerUrl,
  PARTNERS,
  parseEnabledPartners,
  partnerFor,
  partnerHeading,
} from "../src/common/constants/partners"

const FRONTEND_DIR = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
)
const env = loadEnv("development", FRONTEND_DIR, "VITE_")
const ENABLED = parseEnabledPartners(env.VITE_PARTNERS_ENABLED)
const MODULE_ON = env.VITE_FEATURE_PARTNER_CTAS === "true"
const MORTGAGE_PARTNER = partnerFor("mortgage", ENABLED, MODULE_ON)

test.describe("partner config", () => {
  test("UTM parameters are added and the affiliate id is kept", () => {
    const url = new URL(
      buildPartnerUrl(
        { url: "https://partner.example/start?aff=heimpath" },
        "affordability",
      ),
    )
    expect(url.searchParams.get("aff")).toBe("heimpath")
    expect(url.searchParams.get("utm_source")).toBe("heimpath")
    expect(url.searchParams.get("utm_medium")).toBe("calculator")
    expect(url.searchParams.get("utm_campaign")).toBe("affordability")
  })

  test("a partner shows only with the module on and its id enabled", () => {
    const hypofriend = parseEnabledPartners(" Hypofriend , ")
    expect(partnerFor("mortgage", hypofriend, true)?.id).toBe("hypofriend")
    expect(partnerFor("mortgage", hypofriend, false)).toBeUndefined()
    expect(partnerFor("mortgage", new Set(), true)).toBeUndefined()
    expect(partnerFor("inspection", hypofriend, true)).toBeUndefined()
  })

  test("the heading uses the amount from the result", () => {
    expect(partnerHeading("mortgage", 400000)).toBe(
      "See which banks would finance €400,000",
    )
    expect(partnerHeading("mortgage")).toBe(
      "Compare mortgage offers from German banks",
    )
    expect(partnerHeading("mortgage", Number.NaN)).toBe(
      "Compare mortgage offers from German banks",
    )
  })

  test("every partner has an analytics id and an https link", () => {
    const analyticsIds = Object.values(ANALYTICS_AFFILIATE_PARTNERS) as string[]
    expect(PARTNERS.map((p) => p.id).sort()).toEqual([...analyticsIds].sort())
    for (const partner of PARTNERS) {
      expect(new URL(partner.url).protocol).toBe("https:")
      expect(partner.pitch.length).toBeGreaterThan(10)
    }
  })
})

test.describe("partner card in the mortgage calculator", () => {
  test.use({ storageState: { cookies: [], origins: [] } })

  test("is labelled as an ad, links with UTMs and logs the click", async ({
    page,
    context,
  }) => {
    test.skip(
      !MORTGAGE_PARTNER,
      "partner cards are off in this build (VITE_FEATURE_PARTNER_CTAS, VITE_PARTNERS_ENABLED)",
    )
    const partner = MORTGAGE_PARTNER!

    await page.goto(
      "/tools/mortgage-calculator?propertyPrice=500000&downPaymentPercent=20&interestRate=3.5&initialRepaymentRate=2&fixedRatePeriod=10",
    )
    const card = page.getByTestId("partner-cta")
    await expect(card).toBeVisible()
    await expect(card).toContainText("Anzeige")
    await expect(card).toContainText("See which banks would finance €400,000")
    await expect(card).toContainText("may receive a commission")

    const link = card.getByRole("link", { name: `Check with ${partner.name}` })
    await expect(link).toHaveAttribute("target", "_blank")
    await expect(link).toHaveAttribute("rel", /sponsored/)
    const href = new URL((await link.getAttribute("href")) ?? "")
    expect(href.searchParams.get("utm_campaign")).toBe("mortgage_amortisation")

    // Keep the test offline: answer the partner's site locally.
    await context.route(`${new URL(partner.url).origin}/**`, (route) =>
      route.fulfill({ status: 200, body: "partner" }),
    )
    const logged = page.waitForRequest(
      (r) =>
        r.url().endsWith("/api/v1/partners/click") && r.method() === "POST",
    )
    const [popup] = await Promise.all([
      context.waitForEvent("page"),
      link.click(),
    ])
    const request = await logged
    expect(request.postDataJSON()).toEqual({
      partner: partner.id,
      category: "mortgage",
      placement: "calculator_result",
      calculator: "mortgage_amortisation",
    })
    await popup.close()
  })
})
