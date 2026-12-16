import "./lib/zodConfig"
import * as Sentry from "@sentry/react"
import { QueryClientProvider } from "@tanstack/react-query"
import { createRouter, RouterProvider } from "@tanstack/react-router"
import { StrictMode } from "react"
import ReactDOM from "react-dom/client"
import { FEATURES } from "./common/constants/features"
import { removeStaticHeadTags } from "./common/seo"
import { ThemeProvider } from "./components/theme-provider"
import { Toaster } from "./components/ui/sonner"
import {
  getLocale,
  i18next,
  initI18n,
  localeFromPath,
  readDeviceLocale,
} from "./i18n"
import { LocaleRoot } from "./i18n/LocaleRoot"
import { localeRewrite, publicPath } from "./i18n/routing"
import { initAnalytics } from "./lib/analytics"
import { resolveRouteTemplate } from "./lib/routeTemplate"
import { queryClient } from "./query/client"
import { initializeApiClient } from "./services"
import "./index.css"
import { routeTree } from "./routeTree.gen"

// Initialize Sentry monitoring
if (import.meta.env.VITE_SENTRY_DSN) {
  Sentry.init({
    dsn: import.meta.env.VITE_SENTRY_DSN,
    environment: import.meta.env.MODE,
  })
}

// Initialize API client with base URL and token handler
initializeApiClient()

// Language (task #323): a /de URL, else the language picked on this device,
// else English. The browser language is not used until the German
// translations ship, so nobody gets German number formats in English copy.
await initI18n(
  (FEATURES.germanLanguage && localeFromPath(window.location.pathname)) ||
    readDeviceLocale() ||
    "en",
)

/** The address bar's URL in the current language ("/" <-> "/de"). */
function localizedHref(): string | undefined {
  const { pathname, search, hash } = window.location
  const next = publicPath(pathname, getLocale())
  return next === pathname ? undefined : next + search + hash
}

// A German device opening "/" lands on "/de" (and the reverse).
const startHref = localizedHref()
if (startHref) window.history.replaceState(window.history.state, "", startHref)

const router = createRouter({
  routeTree,
  rewrite: localeRewrite,
  context: { queryClient },
  defaultPreloadStaleTime: 0,
  scrollRestoration: true,
})

// Switching language moves pages with a German version to their /de URL, and
// refetches data the API answers in the request language (plan steps).
// Requests still running were sent in the old language: cancel them first,
// or their answer lands after the switch and clears the invalidation (an
// English page with German plan steps after /de/journeys/... in English).
i18next.on("languageChanged", () => {
  const href = localizedHref()
  if (href) router.history.replace(href)
  void queryClient.cancelQueries().then(() => queryClient.invalidateQueries())
})

// Cookieless analytics; a no-op unless the VITE_UMAMI_* env vars are set.
// Payloads only carry route templates, resolved by the router.
initAnalytics((pathname) => resolveRouteTemplate(router, pathname))

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router
  }
}

// <HeadContent /> renders the title, meta and canonical tags of every route
// (root defaults included); drop the static copies so each appears once.
removeStaticHeadTags()

ReactDOM.createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ThemeProvider
      defaultTheme="light"
      storageKey="heimpath-theme"
      legacyStorageKey="vite-ui-theme"
    >
      <QueryClientProvider client={queryClient}>
        <LocaleRoot>
          <RouterProvider router={router} />
        </LocaleRoot>
        <Toaster richColors closeButton />
      </QueryClientProvider>
    </ThemeProvider>
  </StrictMode>,
)
