/**
 * App top bar. Desktop: wordmark, the five destinations, pass status and the
 * account menu. Mobile: a slim bar with the wordmark and the avatar only; the
 * destinations move to the bottom tab bar.
 */

import { Link, useRouterState } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { cn } from "@/common/utils"
import { Logo } from "@/components/Common/Logo"
import { NavUserMenu } from "@/components/Common/NavUserMenu"
import useAuth from "@/hooks/useAuth"
import { activeDestination, ariaCurrentFor, DESTINATIONS } from "./navigation"
import { PassStatus } from "./PassStatus"

/******************************************************************************
                              Constants
******************************************************************************/

const FOCUS_RING =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"

/******************************************************************************
                              Components
******************************************************************************/

/** The five destinations as text links (desktop only). */
function DesktopNav() {
  const { t } = useTranslation("shell")
  const pathname = useRouterState({ select: (s) => s.location.pathname })
  const active = activeDestination(pathname)

  return (
    <nav aria-label="Main" className="hidden md:block">
      <ul className="flex gap-1">
        {DESTINATIONS.map((dest) => {
          const isActive = active?.path === dest.path
          return (
            <li key={dest.path}>
              <Link
                to={dest.path}
                aria-current={ariaCurrentFor(pathname, dest)}
                className={cn(
                  "block rounded-md px-2.5 py-1.5 whitespace-nowrap text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground",
                  isActive && "bg-muted text-foreground",
                  FOCUS_RING,
                )}
              >
                {t(`nav.${dest.key}.title`)}
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}

/** Default component. Sticky top bar of the app. */
function TopBar() {
  const { t } = useTranslation("shell")
  const { user } = useAuth()

  return (
    <header
      className="sticky top-0 z-40 border-b bg-background/95 backdrop-blur-sm"
      data-testid="app-top-bar"
    >
      <div className="flex h-[52px] items-center gap-8 px-4 md:h-14 md:gap-4 md:px-6 lg:gap-8 lg:px-8">
        <Link
          to="/dashboard"
          aria-label={t("homeLink")}
          className={cn("rounded-sm", FOCUS_RING)}
        >
          <Logo variant="app" asLink={false} />
        </Link>
        <DesktopNav />
        <div className="ml-auto flex items-center gap-4">
          <PassStatus user={user} className="hidden lg:inline" />
          <NavUserMenu />
        </div>
      </div>
    </header>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { TopBar }
