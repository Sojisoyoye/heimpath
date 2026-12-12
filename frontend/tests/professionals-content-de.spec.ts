/**
 * Professionals' bios, reviews and languages in the reader's language
 * (task #323), against a mocked API: every /api/v1 call is answered here and
 * a `logged_in` cookie stands in for a real session.
 *
 * The mock answers the profile by the request's Accept-Language, as the API
 * does: German readers get a machine-translated bio and review, English
 * readers the English originals.
 *
 * Needs VITE_FEATURE_PROFESSIONALS_ENABLED; the German tests also need
 * VITE_FEATURE_GERMAN_ENABLED.
 */

import { expect, type Page, type Route, test } from "@playwright/test"

const FLAG_ON = (name: string) => process.env[name] === "true"

test.skip(
  !FLAG_ON("VITE_FEATURE_PROFESSIONALS_ENABLED"),
  "Professionals directory is off in this build",
)
test.use({ storageState: { cookies: [], origins: [] } })

const PROFESSIONAL_ID = "99999999-9999-4999-8999-999999999999"
const BIO =
  "Advises foreign buyers on purchase contracts and land register entries."
const BIO_DE =
  "Berät ausländische Käufer zu Kaufverträgen und Grundbucheinträgen."
const REVIEW = "Explained every clause before the notary appointment."
const REVIEW_DE = "Hat vor dem Notartermin jede Klausel erklärt."

function user(language: "de" | "en") {
  return {
    id: "66666666-6666-4666-8666-666666666666",
    email: "leser@example.com",
    full_name: "Test Leser",
    is_active: true,
    is_superuser: false,
    email_verified: true,
    onboarding_completed: true,
    preferred_language: language,
    subscription_tier: "free",
  }
}

function localized(original: string, translated: string | null) {
  return translated
    ? { text: translated, original, is_machine_translated: true }
    : { text: original, original, is_machine_translated: false }
}

function professional(german: boolean) {
  return {
    id: PROFESSIONAL_ID,
    name: "Dr. Priya Sharma",
    type: "lawyer",
    city: "Leipzig",
    languages: ["de", "en", "hi"],
    description: BIO,
    description_de: null,
    description_localized: localized(BIO, german ? BIO_DE : null),
    email: null,
    phone: null,
    website: null,
    is_verified: true,
    average_rating: 5,
    review_count: 1,
    recommendation_rate: null,
    review_highlights: null,
    click_count: 0,
    created_at: "2026-11-01T10:00:00Z",
  }
}

function profile(german: boolean) {
  return {
    ...professional(german),
    reviews: [
      {
        id: "77777777-7777-4777-8777-777777777777",
        professional_id: PROFESSIONAL_ID,
        rating: 5,
        comment: REVIEW,
        comment_localized: localized(REVIEW, german ? REVIEW_DE : null),
        service_used: null,
        language_used: null,
        would_recommend: null,
        response_time_rating: null,
        created_at: "2026-11-20T10:00:00Z",
      },
    ],
  }
}

function answer(route: Route, language: "de" | "en") {
  const request = route.request()
  const apiPath = new URL(request.url()).pathname.replace(/^.*\/api\/v1/, "")
  const german = (request.headers()["accept-language"] ?? "").startsWith("de")
  const routes: Record<string, unknown> = {
    "/users/me": user(language),
    "/professionals/filters": {
      cities: ["Leipzig"],
      languages: ["en", "de", "hi"],
    },
    "/professionals/saved": { items: [], total: 0 },
    "/professionals/": {
      data: [professional(german)],
      count: 1,
      total: 1,
      page: 1,
      page_size: 20,
    },
    [`/professionals/${PROFESSIONAL_ID}`]: profile(german),
  }
  if (apiPath in routes) return route.fulfill({ json: routes[apiPath] })
  if (request.method() === "GET") {
    return route.fulfill({ json: { data: [], count: 0 } })
  }
  return route.fulfill({ json: {} })
}

async function openAs(
  page: Page,
  baseURL: string | undefined,
  language: "de" | "en",
  path: string,
) {
  await page
    .context()
    .addCookies([
      { name: "logged_in", value: "1", url: baseURL ?? "http://localhost" },
    ])
  await page.route("**/api/v1/**", (route) => answer(route, language))
  await page.goto(path)
  await expect(page.locator("html")).toHaveAttribute("lang", language)
}

test.describe("professionals in German", () => {
  test.skip(
    !FLAG_ON("VITE_FEATURE_GERMAN_ENABLED"),
    "German version is off in this build",
  )

  test("a profile shows the translated bio and review, with the originals", async ({
    page,
    baseURL,
  }) => {
    await openAs(page, baseURL, "de", `/professionals/${PROFESSIONAL_ID}`)
    const main = page.getByRole("main")

    await expect(main.getByText(BIO_DE)).toBeVisible()
    await expect(main.getByText(REVIEW_DE)).toBeVisible()
    await expect(main.getByText("Deutsch, Englisch, Hindi")).toBeVisible()
    await expect(main.getByText(BIO, { exact: true })).toHaveCount(0)

    const bio = main.getByTestId("localized-text").first()
    await expect(bio).toContainText("Automatisch übersetzt · Original anzeigen")
    await bio.getByRole("button", { name: "Original anzeigen" }).click()
    await expect(bio.getByText(BIO)).toBeVisible()
    await expect(bio).toContainText("Originaltext · Übersetzung anzeigen")
    await bio.getByRole("button", { name: "Übersetzung anzeigen" }).click()
    await expect(bio.getByText(BIO_DE)).toBeVisible()
  })

  test("the directory names languages in German", async ({
    page,
    baseURL,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await openAs(page, baseURL, "de", "/professionals")
    const main = page.getByRole("main")

    await expect(main.getByText("Deutsch, Englisch, Hindi")).toBeVisible()
    await expect(main.getByText(BIO_DE)).toBeVisible()
    await expect(main.getByText("Automatisch übersetzt")).toBeVisible()

    await main.getByRole("combobox").nth(2).click()
    const options = page.getByRole("option")
    await expect(options).toHaveText([
      "Alle Sprachen",
      "Deutsch",
      "Englisch",
      "Hindi",
    ])
    await page.keyboard.press("Escape")

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    )
    expect(overflow).toBeLessThanOrEqual(0)
  })
})

test.describe("professionals in English", () => {
  test("a profile shows the originals with no translation label", async ({
    page,
    baseURL,
  }) => {
    await openAs(page, baseURL, "en", `/professionals/${PROFESSIONAL_ID}`)
    const main = page.getByRole("main")

    await expect(main.getByText(BIO)).toBeVisible()
    await expect(main.getByText(REVIEW)).toBeVisible()
    await expect(main.getByText("German, English, Hindi")).toBeVisible()
    await expect(main.getByText("Automatically translated")).toHaveCount(0)
    await expect(main.getByTestId("localized-text")).toHaveCount(0)
  })
})
