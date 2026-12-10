/**
 * App Shell
 * Authenticated layout: a top bar with the four destinations on desktop, a
 * slim top bar plus a bottom tab bar on mobile, the email-verification banner
 * and the footer (docs/product/in-app-ux-redesign.md §4.5). Used by the
 * `_layout` routes and by `_public` pages for logged-in users.
 */

import type { ReactNode } from "react"

import { cn } from "@/common/utils"
import { useAuthSync } from "@/hooks/useAuthSync"
import { AppFooter } from "./AppFooter"
import { BottomTabBar } from "./BottomTabBar"
import { EmailVerificationBanner } from "./EmailVerificationBanner"
import { useShellWidthClass } from "./layoutWidth"
import { TopBar } from "./TopBar"

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. App shell around `children`. */
function AppShell({ children }: Readonly<{ children: ReactNode }>) {
  useAuthSync()
  const widthClass = useShellWidthClass()

  return (
    // --app-tab-bar-height is the mobile tab bar's height (0 from md). The
    // shell pads by it so nothing hides behind the bar, and fixed bottom bars
    // of a page sit above it: bottom-[var(--app-tab-bar-height,0px)]. It is
    // set on <html> so rules there (scroll-padding) and portals can read it.
    <div className="flex min-h-svh flex-col pb-[var(--app-tab-bar-height)] [html:has(&)]:[--app-tab-bar-height:calc(62px+env(safe-area-inset-bottom))] md:[html:has(&)]:[--app-tab-bar-height:0px]">
      <a
        href="#main-content"
        className="sr-only z-50 rounded-md bg-background px-3 py-2 text-sm font-medium focus:not-sr-only focus:fixed focus:left-4 focus:top-3 focus:outline-2 focus:outline-ring"
      >
        Skip to content
      </a>
      <TopBar />
      <EmailVerificationBanner />
      <main
        id="main-content"
        tabIndex={-1}
        className={cn(
          "mx-auto w-full min-w-0 flex-1 overflow-x-clip px-4 pt-6 pb-16 outline-none md:px-8 md:pt-12",
          widthClass,
        )}
      >
        {children}
      </main>
      <AppFooter className={widthClass} />
      <BottomTabBar />
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { AppShell }
