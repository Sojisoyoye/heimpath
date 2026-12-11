import type { QueryClient } from "@tanstack/react-query"
import { ReactQueryDevtools } from "@tanstack/react-query-devtools"
import {
  createRootRouteWithContext,
  HeadContent,
  Outlet,
} from "@tanstack/react-router"
import { TanStackRouterDevtools } from "@tanstack/react-router-devtools"
import { DEFAULT_TITLE, seoMeta } from "@/common/seo"
import ErrorBoundary from "@/components/Common/ErrorBoundary"
import ErrorComponent from "@/components/Common/ErrorComponent"
import NotFound from "@/components/Common/NotFound"

/** Router context shared with every route's `loader` — carries the
 * request-scoped `queryClient` so loaders can call `ensureQueryData`
 * against the same client the component tree reads from (critical for
 * SSR, where each render gets its own QueryClient instance). */
interface IRouterContext {
  queryClient: QueryClient
}

export const Route = createRootRouteWithContext<IRouterContext>()({
  // Site-wide defaults; a route's own head() overrides them tag by tag.
  // Every page then gets its tags from <HeadContent />, and main.tsx drops
  // the static copies from index.html so none is doubled.
  head: () => seoMeta({ title: DEFAULT_TITLE }),
  component: () => (
    <>
      <HeadContent />
      <ErrorBoundary>
        <Outlet />
      </ErrorBoundary>
      {/* Dev-only tools; kept off small screens so their floating buttons
          don't cover the mobile tab bar. */}
      <div className="hidden md:block">
        <TanStackRouterDevtools position="bottom-right" />
        <ReactQueryDevtools initialIsOpen={false} />
      </div>
    </>
  ),
  notFoundComponent: () => <NotFound />,
  errorComponent: () => <ErrorComponent />,
})
