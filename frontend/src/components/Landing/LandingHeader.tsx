import { Link } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { Appearance } from "@/components/Common/Appearance"
import { LanguageSwitch } from "@/components/Common/LanguageSwitch"
import { Logo } from "@/components/Common/Logo"
import { NavUserMenu } from "@/components/Common/NavUserMenu"
import { Button } from "@/components/ui/button"
import { isLoggedIn } from "@/hooks/useAuth"

import { LandingMobileMenu } from "./LandingMobileMenu"

/******************************************************************************
                              Components
******************************************************************************/

/** The short label below sm, the full one from sm up. */
function ResponsiveLabel(props: Readonly<{ short: string; full: string }>) {
  return (
    <>
      <span className="sm:hidden">{props.short}</span>
      <span className="hidden sm:inline">{props.full}</span>
    </>
  )
}

/** Default component. Sticky header for the landing page. */
function LandingHeader() {
  const { t } = useTranslation("landing")
  const authenticated = isLoggedIn()

  return (
    <header className="sticky top-0 z-50 border-b bg-background/80 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 md:px-6">
        {/* Below sm: the compact logo, shorter CTA and Dashboard labels, and
            Pricing, the site links, Log in and the theme switch move into the
            menu at the far right, so the CTA and the language switch fit a
            360px screen. */}
        <div className="hidden sm:block">
          <Logo variant="full" />
        </div>
        <div className="sm:hidden">
          <Logo variant="app" />
        </div>

        <div className="flex items-center gap-1 sm:gap-2">
          <Button
            variant="ghost"
            size="sm"
            asChild
            className="hidden px-2 sm:inline-flex sm:px-3"
          >
            <Link to="/pricing">{t("header.pricing")}</Link>
          </Button>
          <LanguageSwitch compact />
          <div className="hidden sm:block">
            <Appearance />
          </div>
          {authenticated ? (
            <>
              <Button variant="outline" size="sm" asChild>
                <Link to="/dashboard">
                  <ResponsiveLabel
                    short={t("header.dashboardShort")}
                    full={t("header.dashboard")}
                  />
                </Link>
              </Button>
              <NavUserMenu />
            </>
          ) : (
            <>
              <Button
                variant="ghost"
                size="sm"
                asChild
                className="hidden sm:inline-flex"
              >
                <Link to="/login">{t("actions.logIn")}</Link>
              </Button>
              {/* The free evaluation: try before buying (audit §3.4). */}
              {/* Outline: the page's own hero or CTA is the one teal action. */}
              <Button size="sm" variant="outline" asChild>
                <Link to="/tools/roi-calculator">
                  <ResponsiveLabel
                    short={t("header.checkFreeShort")}
                    full={t("actions.checkFree")}
                  />
                </Link>
              </Button>
            </>
          )}
          <LandingMobileMenu showLogIn={!authenticated} />
        </div>
      </div>
    </header>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { LandingHeader }
