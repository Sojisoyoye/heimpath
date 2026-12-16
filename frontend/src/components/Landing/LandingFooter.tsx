import { Link } from "@tanstack/react-router"
import type { MouseEvent } from "react"
import { Fragment } from "react"
import { useTranslation } from "react-i18next"
import { FEATURES } from "@/common/constants/features"
import { inEnglishNotes } from "@/common/constants/translatedContent"
import { cn } from "@/common/utils"
import { FooterShareLinks } from "@/components/Common/FooterShareLinks"
import { Logo } from "@/components/Common/Logo"
import { SocialLinks } from "@/components/Common/SocialLinks"
import { Separator } from "@/components/ui/separator"
import { getLocale, type Locale } from "@/i18n"
import type enLanding from "@/i18n/locales/en/landing.json"
import { publicPath } from "@/i18n/routing"
import { useChangeLocale } from "@/i18n/useLanguage"

type FooterColumnKey = keyof typeof enLanding.footer.columns
type FooterLinkKey = keyof typeof enLanding.footer.links

/******************************************************************************
                              Constants
******************************************************************************/

/** [title key, [label key, href][]]; copy under footer.columns / footer.links. */
const FOOTER_COLUMNS: readonly [
  FooterColumnKey,
  readonly [FooterLinkKey, string][],
][] = [
  [
    "product",
    [
      ["features", "/#features"],
      ["howItWorks", "/#how-it-works"],
      ["pricing", "/pricing"],
      ...(FEATURES.portfolio
        ? [["portfolio", "/portfolio"] as [FooterLinkKey, string]]
        : []),
    ],
  ],
  [
    "tools",
    [
      ["costCalculator", "/tools/property-cost-calculator"],
      ["mortgageCalculator", "/tools/mortgage-calculator"],
      ["roiCalculator", "/tools/roi-calculator"],
    ],
  ],
  [
    "learn",
    [
      ["guides", "/guides"],
      ["laws", "/laws"],
      ["glossary", "/glossary"],
    ],
  ],
  ["company", [["contact", "/contact"]]],
  [
    "legal",
    [
      ["terms", "/terms"],
      ["privacy", "/privacy"],
      ["imprint", "/imprint"],
    ],
  ],
]

/** The landing page in each language, as plain links crawlers can follow. */
const LANGUAGE_LINKS: readonly {
  locale: Locale
  href: string
  label: string
}[] = [
  { locale: "en", href: "/", label: "English" },
  { locale: "de", href: "/de", label: "Deutsch" },
]

const LINK_CLASS =
  "text-sm text-muted-foreground transition-colors hover:text-foreground"

/** Check if href is an internal route (starts with / but not a hash anchor or mailto:). */
function isInternalRoute(href: string): boolean {
  return (
    href.startsWith("/") && !href.includes("#") && !href.startsWith("mailto:")
  )
}

/******************************************************************************
                              Components
******************************************************************************/

/** Footer link — uses TanStack Link for internal routes, plain <a> otherwise.
 * Links to a section of the landing page stay in the current language. */
function FooterLink(props: { href: string; children: React.ReactNode }) {
  const { href, children } = props

  if (isInternalRoute(href)) {
    return (
      <Link to={href} className={LINK_CLASS}>
        {children}
      </Link>
    )
  }

  const resolved = href.startsWith("/#")
    ? `${publicPath("/", getLocale())}${href.slice(1)}`
    : href
  return (
    <a href={resolved} className={LINK_CLASS}>
      {children}
    </a>
  )
}

/** Switch language on a plain click; modified clicks open the URL. */
function switchLanguage(
  event: MouseEvent<HTMLAnchorElement>,
  locale: Locale,
  switchLocale: (next: Locale) => Promise<void>,
) {
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey)
    return
  event.preventDefault()
  void switchLocale(locale)
}

/** "English · Deutsch": switches language and remembers it on this device;
 * main.tsx then moves the address bar between / and /de. */
function LanguageLinks() {
  const { t, i18n } = useTranslation("landing")
  const switchLocale = useChangeLocale()

  return (
    <nav
      aria-label={t("footer.language")}
      className="flex items-center justify-center gap-2"
      data-testid="footer-language"
    >
      {LANGUAGE_LINKS.map(({ locale, href, label }, i) => {
        const current = i18n.language === locale
        return (
          <Fragment key={locale}>
            {i > 0 && (
              <span
                aria-hidden="true"
                className="text-sm text-muted-foreground"
              >
                ·
              </span>
            )}
            <a
              href={href}
              lang={locale}
              hrefLang={locale}
              aria-current={current ? "true" : undefined}
              onClick={(event) => switchLanguage(event, locale, switchLocale)}
              className={cn(
                LINK_CLASS,
                current && "font-medium text-foreground",
              )}
            >
              {label}
            </a>
          </Fragment>
        )
      })}
    </nav>
  )
}

/** Default component. Landing page footer with navigation columns. */
function LandingFooter() {
  const { t } = useTranslation("landing")
  const currentYear = new Date().getFullYear()

  return (
    <footer className="border-t bg-muted/30" data-testid="site-footer">
      <div className="mx-auto max-w-7xl px-4 py-12 md:px-6">
        <div className="grid gap-8 md:grid-cols-3 lg:grid-cols-6">
          {/* Brand column */}
          <div className="space-y-4">
            <Logo variant="full" asLink={false} />
            <p className="max-w-xs text-sm text-muted-foreground">
              {t("footer.tagline")}
            </p>
            <SocialLinks className="-ml-1" />
          </div>

          {/* Navigation columns */}
          {FOOTER_COLUMNS.map(([title, links]) => (
            <div key={title}>
              <h3 className="mb-3 text-sm font-semibold">
                {t(`footer.columns.${title}`)}
              </h3>
              <ul className="space-y-2">
                {links.map(([label, href]) => (
                  <li key={label}>
                    <FooterLink href={href}>
                      {t(`footer.links.${label}`, inEnglishNotes())}
                    </FooterLink>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <Separator className="my-8" />

        <FooterShareLinks />

        <Separator className="my-8" />

        {FEATURES.germanLanguage && (
          <div className="mb-4">
            <LanguageLinks />
          </div>
        )}

        <p className="text-center text-xs text-muted-foreground">
          {t("footer.copyright", { year: currentYear })}
        </p>
      </div>
    </footer>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { LandingFooter }
