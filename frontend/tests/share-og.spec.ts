/**
 * Share surfaces E2E Test
 *
 * The shared evaluation page leads with a verdict card and has one call to
 * action ("Check your own apartment for free"). Shared pages point og:image at a
 * share image, the public pages at their generated static image, and the
 * public footer carries plain share links (copy, WhatsApp, email).
 */

import {
  type APIRequestContext,
  type Browser,
  expect,
  type Page,
  test,
} from "@playwright/test"

// Direct API calls below are authenticated by the session cookie, so they
// need the same CSRF header the app's API client sends.
test.use({ extraHTTPHeaders: { "X-Requested-With": "XMLHttpRequest" } })

const LOGGED_OUT = { storageState: { cookies: [], origins: [] } }
const CTA = "Check your own apartment for free"
const SITE = "https://heimpath.com"

/** `text` as a literal inside a RegExp. */
function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
}

const EVALUATION_INPUT = {
  name: "Sonnenallee 100 flat",
  inputs: {
    property_info: {
      address: "Sonnenallee 100, 12045 Berlin",
      square_meters: 60,
      purchase_price: 300000,
    },
    rent: {
      rent_per_sqm: 12,
      personal_taxable_income: 87654,
      marginal_tax_rate_percent: 42,
    },
    operating_costs: {},
    financing: { loan_percent: 80 },
  },
}

/** Save a record and opt in to sharing; returns its id and share id. */
async function createShare(
  request: APIRequestContext,
  path: string,
  data: Record<string, unknown>,
): Promise<{ id: string; shareId: string }> {
  const saved = await request.post(`/api/v1${path}`, { data })
  expect(saved.status()).toBe(201)
  const { id } = (await saved.json()) as { id: string }
  const shared = await request.post(`/api/v1${path}/${id}/share`)
  expect(shared.status()).toBe(200)
  const { share_id: shareId } = (await shared.json()) as { share_id: string }
  return { id, shareId }
}

/** Run `fn` with a fresh logged-out page; the context is always closed. */
async function asVisitor(browser: Browser, fn: (page: Page) => Promise<void>) {
  const context = await browser.newContext(LOGGED_OUT)
  try {
    await fn(await context.newPage())
  } finally {
    await context.close()
  }
}

/**
 * Wait until the route's og:image (the last one, after index.html's default)
 * matches, and return it. Routes load lazily, so the tag can lag the page.
 */
async function expectOgImage(
  page: Page,
  expected: string | RegExp,
): Promise<string> {
  const last = page.locator('meta[property="og:image"]').last()
  const read = async () => (await last.getAttribute("content")) ?? ""
  if (typeof expected === "string") {
    await expect.poll(read).toBe(expected)
  } else {
    await expect.poll(read).toMatch(expected)
  }
  return read()
}

test.describe("shared property evaluation", () => {
  test("leads with the verdict and has one CTA", async ({ page, browser }) => {
    const { id, shareId } = await createShare(
      page.request,
      "/calculators/property-evaluations",
      EVALUATION_INPUT,
    )

    try {
      await asVisitor(browser, async (visitor) => {
        await visitor.goto(`/shared/evaluation/${shareId}`)
        const main = visitor.locator("main")

        const verdict = visitor.getByTestId("shared-verdict")
        await expect(verdict).toBeVisible()
        await expect(
          verdict.getByRole("heading", { name: /a month before tax$/ }),
        ).toBeVisible()
        await expect(verdict.getByText("Gross rental yield")).toBeVisible()
        await expect(verdict.getByText("€300,000")).toBeVisible()
        // Sign and words, not colour alone
        await expect(verdict.getByRole("heading")).toHaveText(/[+−]€\d/)

        // Exactly one call to action, and the old ones are gone
        const cta = main.getByRole("link", { name: CTA })
        await expect(cta).toHaveCount(1)
        await expect(cta).toHaveAttribute("href", "/tools/roi-calculator")
        for (const old of ["Create an account", "Log in", "Get Started"]) {
          await expect(main.getByRole("link", { name: old })).toHaveCount(0)
        }

        // The verdict comes before the CTA, both before the details
        const order = await main.evaluate((el, cta) => {
          const text = el.textContent ?? ""
          return [
            text.indexOf("Verdict before tax"),
            text.indexOf(cta),
            text.indexOf("Rent and Running Costs"),
          ]
        }, CTA)
        expect(order[0]).toBeLessThan(order[1])
        expect(order[1]).toBeLessThan(order[2])

        // The share image of this share, without name or address
        const image = await expectOgImage(
          visitor,
          new RegExp(`/api/v1/og/evaluation/${shareId}\\.png$`),
        )
        const png = await visitor.request.get(image)
        expect(png.status()).toBe(200)
        expect(png.headers()["content-type"]).toBe("image/png")
        expect(png.headers()["cache-control"]).toBe("no-store")

        const ogTitle = await visitor
          .locator('meta[property="og:title"]')
          .last()
          .getAttribute("content")
        expect(ogTitle).not.toContain("Sonnenallee")
      })
    } finally {
      await page.request.delete(
        `/api/v1/calculators/property-evaluations/${id}`,
      )
    }
  })

  test("not-found state links to the homepage", async ({ browser }) => {
    await asVisitor(browser, async (visitor) => {
      await visitor.goto("/shared/evaluation/doesNotExist1")
      await expect(
        visitor.getByRole("heading", { name: "Shared calculation not found" }),
      ).toBeVisible()
      await expect(
        visitor.getByRole("link", { name: "Go to the homepage" }),
      ).toHaveAttribute("href", "/")
      await expect(
        visitor.locator("main").getByRole("link", { name: CTA }),
      ).toHaveCount(1)
    })
  })
})

test.describe("other shared pages", () => {
  test("financing and hidden costs: one CTA and an og:image", async ({
    page,
    browser,
  }) => {
    const financing = await createShare(
      page.request,
      "/financing/eligibility",
      {
        name: "Hauptstr. 5 mortgage",
        employment_status: "permanent",
        employment_years: 4,
        monthly_net_income: 4321,
        monthly_debt: 155,
        available_down_payment: 80000,
        schufa_rating: "good",
        residency_status: "eu_citizen",
      },
    )
    const costs = await createShare(page.request, "/calculators/hidden-costs", {
      name: "Shared costs for OG",
      property_price: 300000,
      state_code: "BE",
      property_type: "apartment",
    })

    try {
      await asVisitor(browser, async (visitor) => {
        await visitor.goto(`/shared/financing/${financing.shareId}`)
        await expect(visitor.getByText("Max Loan Estimate")).toBeVisible()
        await expect(
          visitor.locator("main").getByRole("link", { name: CTA }),
        ).toHaveCount(1)
        await expectOgImage(
          visitor,
          new RegExp(`/api/v1/og/financing/${financing.shareId}\\.png$`),
        )

        await visitor.goto(`/shared/hidden-costs/${costs.shareId}`)
        await expect(visitor.getByText("Total Cost of Ownership")).toBeVisible()
        await expect(
          visitor.locator("main").getByRole("link", { name: CTA }),
        ).toHaveCount(1)
        await expectOgImage(visitor, `${SITE}/images/og/default.png`)
      })
    } finally {
      await page.request.delete(`/api/v1/financing/eligibility/${financing.id}`)
      await page.request.delete(`/api/v1/calculators/hidden-costs/${costs.id}`)
    }
  })
})

test.describe("og:image on public routes", () => {
  test.use(LOGGED_OUT)

  const ROUTES: [string, string][] = [
    ["/", "default"],
    ["/tools", "tools"],
    ["/tools/roi-calculator", "tool-roi-calculator"],
    ["/tools/grunderwerbsteuer/bayern", "grunderwerbsteuer-bayern"],
    ["/guides/berlin", "guide-berlin"],
    ["/glossary", "glossary"],
    ["/laws", "laws"],
    ["/articles", "articles"],
    ["/mortgages", "mortgages"],
    ["/mortgages/eu-blue-card", "mortgage-eu-blue-card"],
  ]

  for (const [route, key] of ROUTES) {
    test(`${route} uses the ${key} image`, async ({ page }) => {
      await page.goto(route)
      await expectOgImage(page, `${SITE}/images/og/${key}.png`)
      const file = await page.request.get(`/images/og/${key}.png`)
      expect(file.status()).toBe(200)
      expect((await file.body()).length).toBeLessThan(100_000)
    })
  }
})

test.describe("footer share links", () => {
  test.use(LOGGED_OUT)

  test("public pages share the current page", async ({ page, context }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"])
    await page.goto("/tools/roi-calculator")
    const footer = page.getByTestId("footer-share")
    await expect(
      footer.getByText("Know someone buying property in Germany?"),
    ).toBeVisible()

    // Links point at the site being browsed (staging shares staging,
    // production shares production), not a fixed host.
    const origin = new URL(page.url()).origin
    const shared = encodeURIComponent(`${origin}/tools/roi-calculator`)
    const whatsapp = footer.getByRole("link", { name: "WhatsApp" })
    await expect(whatsapp).toHaveAttribute(
      "href",
      new RegExp(`^https://wa\\.me/\\?text=.*${escapeRegExp(shared)}$`),
    )
    await expect(whatsapp).toHaveAttribute("rel", /noopener/)
    await expect(footer.getByRole("link", { name: "Email" })).toHaveAttribute(
      "href",
      new RegExp(`^mailto:\\?subject=.*${escapeRegExp(shared)}$`),
    )

    await footer.getByRole("button", { name: "Copy link" }).click()
    await expect(footer.getByText("Link copied")).toBeVisible()
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
      `${origin}/tools/roi-calculator`,
    )
  })

  test("shared pages share the homepage, not the private link", async ({
    page,
  }) => {
    await page.goto("/shared/evaluation/doesNotExist1")
    const whatsapp = page
      .getByTestId("footer-share")
      .getByRole("link", { name: "WhatsApp" })
    const home = encodeURIComponent(`${new URL(page.url()).origin}/`)
    await expect(whatsapp).toHaveAttribute(
      "href",
      new RegExp(`${escapeRegExp(home)}$`),
    )
  })
})
