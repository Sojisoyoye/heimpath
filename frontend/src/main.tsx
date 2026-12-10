import * as Sentry from "@sentry/react"
import { QueryClientProvider } from "@tanstack/react-query"
import { createRouter, RouterProvider } from "@tanstack/react-router"
import { StrictMode } from "react"
import ReactDOM from "react-dom/client"
import { ThemeProvider } from "./components/theme-provider"
import { Toaster } from "./components/ui/sonner"
import { initI18n, localeFromPath, readDeviceLocale } from "./i18n"
import { LocaleRoot } from "./i18n/LocaleRoot"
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
initI18n(localeFromPath(window.location.pathname) ?? readDeviceLocale() ?? "en")

const router = createRouter({
  routeTree,
  context: { queryClient },
  defaultPreloadStaleTime: 0,
  scrollRestoration: true,
})

// Cookieless analytics; a no-op unless the VITE_UMAMI_* env vars are set.
// Payloads only carry route templates, resolved by the router.
initAnalytics((pathname) => resolveRouteTemplate(router, pathname))

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router
  }
}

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
