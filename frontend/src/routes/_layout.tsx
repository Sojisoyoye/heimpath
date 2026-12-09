import { createFileRoute, Outlet, redirect } from "@tanstack/react-router"

import { AppShell } from "@/components/Common/AppShell"
import { isLoggedIn } from "@/hooks/useAuth"

export const Route = createFileRoute("/_layout")({
  component: Layout,
  beforeLoad: async () => {
    // During SSR (prerender), window is undefined — skip the auth redirect.
    // Public SEO content (Articles, Glossary, Laws, Mortgage Guide, Bank
    // Account Guide) lives under the `_public` layout instead — see
    // src/routes/_public.tsx.
    if (typeof window === "undefined") return
    if (!isLoggedIn()) {
      throw redirect({
        to: "/login",
      })
    }
  },
})

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Authenticated app layout. */
function Layout() {
  return (
    <AppShell>
      <Outlet />
    </AppShell>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export default Layout
