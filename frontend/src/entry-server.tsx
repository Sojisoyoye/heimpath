import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import {
  createMemoryHistory,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router"
import { renderToString } from "react-dom/server"

import { OpenAPI } from "./client"
import { initI18n, localeFromPath } from "./i18n"
import { routeTree } from "./routeTree.gen"

export interface IRenderOptions {
  /** Backend origin for route loaders (content pages fetch their data). */
  apiBase?: string
}

export interface IRenderResult {
  html: string
  /**
   * False when the page's loader ran but returned no data (for example the
   * backend was unreachable), so the HTML would only hold an error state.
   */
  hasData: boolean
}

export async function renderPage(
  url: string,
  options: IRenderOptions = {},
): Promise<IRenderResult> {
  if (options.apiBase !== undefined) OpenAPI.BASE = options.apiBase
  initI18n(localeFromPath(url) ?? "en")
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false, staleTime: Number.POSITIVE_INFINITY },
    },
  })
  const memoryHistory = createMemoryHistory({ initialEntries: [url] })
  const router = createRouter({
    routeTree,
    history: memoryHistory,
    context: { queryClient },
    defaultPreloadStaleTime: 0,
  })
  await router.load()
  const matches = router.state.matches
  const leaf = matches[matches.length - 1]
  const leafRoute = leaf
    ? (
        router.routesById as unknown as Record<
          string,
          { options: { loader?: unknown } }
        >
      )[leaf.routeId]
    : undefined
  const hasData = !leafRoute?.options.loader || leaf?.loaderData !== undefined
  const html = renderToString(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
  return { html, hasData }
}

export async function render(url: string): Promise<string> {
  return (await renderPage(url)).html
}
