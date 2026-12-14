/**
 * i18n foundation (task #323): locale resolution, locale-aware formatters,
 * matching translation keys, and <html lang>.
 */

import { readdirSync, readFileSync } from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { expect, test } from "@playwright/test"

import {
  formatCompactNumber,
  formatDate,
  formatDay,
  formatFactor,
  formatMoney,
  formatPct,
  formatPctFromDecimal,
  PERCENT_FORMATTER,
} from "../src/common/utils/formatters"
import {
  localeFromPath,
  localizedPath,
  resolveLocale,
  setCurrentLocale,
  stripLocalePrefix,
  toLocale,
} from "../src/i18n/locales"

const LOCALES_DIR = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../src/i18n/locales",
)

test.describe("locale resolution", () => {
  test("a /de prefix wins, also over a saved language", () => {
    expect(localeFromPath("/de")).toBe("de")
    expect(localeFromPath("/de/tools")).toBe("de")
    expect(localeFromPath("/design")).toBeUndefined()
    expect(localeFromPath("/en/tools")).toBeUndefined()
    expect(resolveLocale({ pathname: "/de/tools", saved: "en" })).toBe("de")
  })

  test("public pages without a prefix are English", () => {
    expect(
      resolveLocale({
        pathname: "/tools",
        isPublicPage: true,
        saved: "de",
        browser: ["de-DE"],
      }),
    ).toBe("en")
  })

  test("in the app: account, then device, then browser, then English", () => {
    expect(resolveLocale({ pathname: "/dashboard", saved: "de" })).toBe("de")
    expect(
      resolveLocale({ pathname: "/dashboard", saved: null, device: "de" }),
    ).toBe("de")
    expect(
      resolveLocale({ pathname: "/dashboard", browser: ["fr-FR", "de-AT"] }),
    ).toBe("de")
    expect(resolveLocale({ pathname: "/dashboard", browser: ["fr"] })).toBe(
      "en",
    )
    expect(toLocale("en_GB")).toBe("en")
    expect(toLocale("xx")).toBeUndefined()
  })

  test("paths switch between languages", () => {
    expect(localizedPath("/tools", "de")).toBe("/de/tools")
    expect(localizedPath("/", "de")).toBe("/de")
    expect(localizedPath("/de/tools", "en")).toBe("/tools")
    expect(stripLocalePrefix("/de")).toBe("/")
  })
})

test.describe("locale-aware formatters", () => {
  test.afterEach(() => setCurrentLocale("en"))

  test("English output is unchanged", () => {
    setCurrentLocale("en")
    expect(formatMoney(189000)).toBe("€189,000")
    expect(formatMoney(-89.5)).toBe("−€90")
    expect(formatMoney(89.175, { cents: true })).toBe("€89.18")
    expect(formatMoney(2, { signed: true })).toBe("+€2")
    expect(PERCENT_FORMATTER.format(0.037)).toBe("3.7%")
    expect(formatDate("2026-12-10T12:00:00Z")).toBe("December 10, 2026")
  })

  test("German uses German formats", () => {
    setCurrentLocale("de")
    expect(formatMoney(189000)).toBe("189.000 €")
    expect(formatMoney(-89.5)).toBe("−90 €")
    expect(formatMoney(89.175, { cents: true })).toBe("89,18 €")
    expect(PERCENT_FORMATTER.format(0.037)).toBe("3,7 %")
    expect(formatDate("2026-12-10T12:00:00Z")).toBe("10. Dezember 2026")
  })
})

test.describe("chart axes, report figures and data dates", () => {
  test.afterEach(() => setCurrentLocale("en"))

  test("English output is unchanged", () => {
    setCurrentLocale("en")
    expect(formatCompactNumber(150000)).toBe("150k")
    expect(formatCompactNumber(1500000)).toBe("1.5M")
    expect(formatCompactNumber(2000000)).toBe("2.0M")
    expect(formatCompactNumber(-25000)).toBe("-25k")
    expect(formatCompactNumber(800)).toBe("800")
    expect(formatCompactNumber(2500000, { thousandsOnly: true })).toBe("2,500k")
    expect(formatCompactNumber(1050, { maxDecimals: 2 })).toBe("1.05k")
    expect(formatPct(3.57)).toBe("3.57%")
    expect(formatPctFromDecimal(0.042)).toBe("4.20%")
    expect(formatFactor(33.2)).toBe("33.2x")
    expect(formatDay("2026-01-15")).toBe("January 15, 2026")
  })

  test("German uses Tsd. and Mio. and German dates", () => {
    setCurrentLocale("de")
    expect(formatCompactNumber(150000)).toBe("150\u00a0Tsd.")
    expect(formatCompactNumber(1500000)).toBe("1,5\u00a0Mio.")
    expect(formatCompactNumber(1050, { maxDecimals: 2 })).toBe("1,05\u00a0Tsd.")
    expect(formatPct(3.57)).toBe("3,57\u00a0%")
    expect(formatPctFromDecimal(0.042)).toBe("4,20\u00a0%")
    expect(formatFactor(33.2)).toBe("33,2x")
    expect(formatDay("2026-01-15")).toBe("15. Januar 2026")
  })
})

test.describe("PDF and print disclaimer", () => {
  const read = (lang: string) =>
    JSON.parse(
      readFileSync(path.join(LOCALES_DIR, lang, "disclaimer.json"), "utf-8"),
    ).pdf as string

  test("English is unchanged and German keeps the legal meaning", () => {
    expect(read("en")).toBe(
      "General information only, not a legal service (RDG) or tax assistance (StBerG). Does not replace a Notar, Rechtsanwalt or Steuerberater. Figures are estimates.",
    )
    const de = read("de")
    for (const term of [
      "Rechtsdienstleistung (RDG)",
      "Hilfeleistung in Steuersachen (StBerG)",
      "Notar, Rechtsanwalt oder Steuerberater",
      "Schätzwerte",
    ]) {
      expect(de).toContain(term)
    }
  })
})

test.describe("translation files", () => {
  function keys(value: unknown, prefix = ""): string[] {
    if (value === null || typeof value !== "object") return [prefix]
    return Object.entries(value as Record<string, unknown>).flatMap(([k, v]) =>
      keys(v, prefix ? `${prefix}.${k}` : k),
    )
  }

  test("every language has the same namespaces and keys as English", () => {
    const languages = readdirSync(LOCALES_DIR)
    const namespaces = readdirSync(path.join(LOCALES_DIR, "en"))
    expect(languages.sort()).toEqual(["de", "en"])
    for (const lang of languages) {
      expect(readdirSync(path.join(LOCALES_DIR, lang)).sort()).toEqual(
        [...namespaces].sort(),
      )
      for (const ns of namespaces) {
        const read = (l: string) =>
          JSON.parse(readFileSync(path.join(LOCALES_DIR, l, ns), "utf-8"))
        expect(keys(read(lang)).sort(), `${lang}/${ns}`).toEqual(
          keys(read("en")).sort(),
        )
      }
    }
  })
})

test.describe("html lang", () => {
  test.use({ storageState: { cookies: [], origins: [] } })

  test("is English by default and follows the language saved on the device", async ({
    page,
  }) => {
    await page.goto("/tools")
    await expect(page.locator("html")).toHaveAttribute("lang", "en")

    await page.evaluate(() => localStorage.setItem("heimpath.locale", "de"))
    await page.goto(
      "/tools/mortgage-calculator?propertyPrice=500000&downPaymentPercent=20&interestRate=3.5&initialRepaymentRate=2&fixedRatePeriod=10",
    )
    await expect(page.locator("html")).toHaveAttribute("lang", "de")
    // Money follows the language: "304.378 €" instead of "€304,378".
    await expect(page.getByText(/304\.378\s€/).first()).toBeVisible()
  })

  test("the 404 page is translated when German is chosen", async ({ page }) => {
    await page.goto("/tools")
    await page.evaluate(() => localStorage.setItem("heimpath.locale", "de"))
    await page.goto("/this-page-does-not-exist")
    await expect(
      page.getByRole("heading", { name: "Seite nicht gefunden" }),
    ).toBeVisible()
    await expect(
      page.getByRole("link", { name: "Zur Startseite" }),
    ).toBeVisible()
  })

  test("English visits do not fetch German locale bundles", async ({
    page,
  }) => {
    const requestedUrls: string[] = []
    page.on("request", (req) => requestedUrls.push(req.url()))

    await page.goto("/tools")
    await expect(page.locator("html")).toHaveAttribute("lang", "en")

    const germanLocaleRequests = requestedUrls.filter((url) =>
      /resources\.de|locales\/de\//.test(url),
    )
    expect(germanLocaleRequests).toEqual([])
  })
})
