/**
 * Public Layout
 * Pathless layout (no URL segment) for content pages that must be readable
 * by anonymous visitors — Articles, Glossary, Laws, the Mortgage Guide and
 * the Bank Account Guide (free top-of-funnel). This route has NO auth guard,
 * so child routes must not render user data without checking isLoggedIn().
 *
 * - Anonymous visitors get the marketing shell (LandingHeader + plain
 *   container + LandingFooter), matching the `/tools` pages.
 * - Logged-in users get the normal app shell with the sidebar, so reading a
 *   law or article doesn't drop them out of the app.
 *
 * The choice is made from the login cookie on first render. The app mounts
 * with createRoot (prerendered HTML is replaced, not hydrated), so this does
 * not cause hydration mismatches; prerendered HTML is always the anonymous
 * shell because there is no cookie at build time.
 */

import { createFileRoute, Outlet } from "@tanstack/react-router"

import { AppShell } from "@/components/Common/AppShell"
import { LandingFooter } from "@/components/Landing/LandingFooter"
import { LandingHeader } from "@/components/Landing/LandingHeader"
import { isLoggedIn } from "@/hooks/useAuth"

export const Route = createFileRoute("/_public")({
  component: PublicLayout,
})

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. App shell when logged in, marketing shell otherwise. */
function PublicLayout() {
  if (isLoggedIn()) {
    return (
      <AppShell>
        <Outlet />
      </AppShell>
    )
  }

  return (
    <div className="flex min-h-svh flex-col">
      <LandingHeader />
      <main className="flex-1">
        <div className="mx-auto max-w-7xl p-6 md:p-8">
          <Outlet />
        </div>
      </main>
      <LandingFooter />
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export default PublicLayout
