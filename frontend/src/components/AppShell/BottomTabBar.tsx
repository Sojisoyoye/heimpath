/**
 * Mobile bottom tab bar: the same four destinations as the top bar, each with
 * an icon and a visible label.
 */

import { Link, useRouterState } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { cn } from "@/common/utils"
import { activeDestination, ariaCurrentFor, DESTINATIONS } from "./navigation"

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Fixed tab bar below 768px. Its height is 62px plus
 * the safe-area inset (1 border + 6 + 4 + 22 icon + 3 + 16 label + 4 + 6);
 * keep --app-tab-bar-height in AppShell/index.tsx in step when it changes. */
function BottomTabBar() {
  const { t } = useTranslation("shell")
  const pathname = useRouterState({ select: (s) => s.location.pathname })
  const active = activeDestination(pathname)

  return (
    <nav
      aria-label={t("mainNav")}
      className="fixed inset-x-0 bottom-0 z-40 border-t bg-background/95 pt-1.5 pb-[calc(6px+env(safe-area-inset-bottom))] backdrop-blur-sm md:hidden"
      data-testid="bottom-tab-bar"
    >
      <ul className="grid grid-cols-5">
        {DESTINATIONS.map((dest) => {
          const isActive = active?.path === dest.path
          const Icon = dest.icon
          return (
            <li key={dest.path}>
              <Link
                to={dest.path}
                aria-current={ariaCurrentFor(pathname, dest)}
                className={cn(
                  "mx-1 flex flex-col items-center gap-[3px] rounded-md py-1 text-[11px] leading-4 font-medium text-ink-3 transition-colors focus-visible:outline-2 focus-visible:outline-ring",
                  isActive && "text-foreground",
                )}
              >
                <Icon className="size-[22px]" strokeWidth={1.6} aria-hidden />
                {t(`nav.${dest.key}.short`)}
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { BottomTabBar }
