/**
 * Cookieless product analytics behind a provider-agnostic API (task #313).
 *
 * The provider is Umami Cloud (EU region). Call sites only use `track()` and
 * the event catalog in `@/common/constants/analyticsEvents`, so the provider
 * can be swapped (e.g. self-hosted Umami or Plausible) by changing this file.
 *
 * Everything is a no-op unless both VITE_UMAMI_WEBSITE_ID and
 * VITE_UMAMI_SCRIPT_URL are set at build time (the script URL must be a plain
 * absolute https:// URL, see analyticsScriptUrl.ts), and nothing runs on the server
 * (Vite SSR prerender): the script is only injected from `initAnalytics()`,
 * which `main.tsx` calls in the browser.
 *
 * Privacy:
 * - Umami sets no cookies and stores nothing on the device.
 * - With Do Not Track or Global Privacy Control on, no script is loaded.
 * - Only the hosts in VITE_UMAMI_DOMAINS (default: the production host) are
 *   tracked, so staging and preview deployments send nothing by default.
 * - Allow-list: page URLs, same-origin referrers and titles are replaced by
 *   the matched route template (e.g. /journeys/$journeyId), or /404, before
 *   any payload leaves the browser. Raw paths, query strings and hashes
 *   (IDs, share tokens, reset tokens) are never sent. External referrers are
 *   reduced to their origin.
 *
 * Pageviews: Umami's tracker hooks history.pushState/replaceState and
 * popstate, which is how TanStack Router navigates, so SPA pageviews are
 * tracked automatically; no router listener is needed.
 */

import type {
  AnalyticsEventName,
  IAnalyticsEventProps,
} from "@/common/constants/analyticsEvents"
import { isSafeAnalyticsScriptUrl } from "./analyticsScriptUrl"

/******************************************************************************
                              Types
******************************************************************************/

type AnalyticsProps = Record<string, string | number | boolean>

type RouteResolver = (pathname: string) => string

/** Rejects keys that the event's props type doesn't declare. */
type Exact<P, Expected> = P & Record<Exclude<keyof P, keyof Expected>, never>

export type TrackArgs<
  E extends AnalyticsEventName,
  P = IAnalyticsEventProps[E],
> = IAnalyticsEventProps[E] extends undefined
  ? []
  : [props: Exact<P, IAnalyticsEventProps[E]>]

export type UmamiPayload = Record<string, unknown> & {
  url?: unknown
  referrer?: unknown
  title?: unknown
}

interface IUmamiTracker {
  track: (event: string, data?: AnalyticsProps) => void
}

declare global {
  interface Window {
    umami?: IUmamiTracker
    /** Dev server only: events are appended here when the array exists. */
    __heimpathAnalyticsLog?: Array<[string, AnalyticsProps | undefined]>
    heimpathAnalyticsBeforeSend?: (
      type: string,
      payload: UmamiPayload,
    ) => UmamiPayload
  }
  interface Navigator {
    globalPrivacyControl?: boolean
  }
}

/******************************************************************************
                              Constants
******************************************************************************/

const WEBSITE_ID = import.meta.env.VITE_UMAMI_WEBSITE_ID?.trim() ?? ""
// TODO(founder): the Umami Cloud EU script host could not be verified from
// the docs, so there is no default. Copy the script URL from the tracking code
// in the Umami dashboard (Settings > Websites > Tracking code).
// Trimmed like the other env values; whitespace inside the URL is still
// rejected by the guard below.
const SCRIPT_URL = import.meta.env.VITE_UMAMI_SCRIPT_URL?.trim() ?? ""
const PRODUCTION_HOST = "heimpath.com"
const DOMAINS = import.meta.env.VITE_UMAMI_DOMAINS?.trim() || PRODUCTION_HOST

/** Build-time flag: analytics is set up for this build (used by the policy). */
export const IS_ANALYTICS_CONFIGURED =
  !!WEBSITE_ID && isSafeAnalyticsScriptUrl(SCRIPT_URL)

const BEFORE_SEND_HOOK = "heimpathAnalyticsBeforeSend"
const MAX_QUEUED_EVENTS = 20
const UNKNOWN_ROUTE = "/404"

/******************************************************************************
                              State
******************************************************************************/

let resolveRoute: RouteResolver = () => UNKNOWN_ROUTE
let isInitialized = false
let isDisabled = false
let isScriptSettled = false
let queuedEvents: Array<[string, AnalyticsProps | undefined]> = []

/******************************************************************************
                              Functions
******************************************************************************/

function isActive(): boolean {
  return typeof window !== "undefined" && IS_ANALYTICS_CONFIGURED && !isDisabled
}

/** Do Not Track or Global Privacy Control is on. */
function hasPrivacySignal(): boolean {
  return (
    navigator.doNotTrack === "1" ||
    navigator.globalPrivacyControl === true ||
    (window as Window & { doNotTrack?: string }).doNotTrack === "1"
  )
}

function routeOf(pathname: string): string {
  return resolveRoute(pathname.split(/[?#]/)[0] || "/")
}

/** Page URL as origin + route template. */
function sanitizeUrl(raw: unknown): string {
  if (typeof raw !== "string" || !raw) return ""
  try {
    const url = new URL(raw, window.location.origin)
    return `${url.origin}${routeOf(url.pathname)}`
  } catch {
    return ""
  }
}

/**
 * Same-origin referrers (Umami sends them as a path) become route templates;
 * external referrers are reduced to their origin.
 */
function sanitizeReferrer(raw: unknown): string {
  if (typeof raw !== "string" || !raw) return ""
  if (raw.startsWith("/")) return routeOf(raw)
  try {
    const url = new URL(raw)
    if (url.origin === window.location.origin) return routeOf(url.pathname)
    return url.origin
  } catch {
    return ""
  }
}

/**
 * Allow-list a tracker payload: only route templates, never raw paths.
 * Exported for tests.
 */
export function sanitizeAnalyticsPayload(payload: UmamiPayload): UmamiPayload {
  const url = sanitizeUrl(payload.url)
  return {
    ...payload,
    url,
    referrer: sanitizeReferrer(payload.referrer),
    title: url ? new URL(url).pathname : "",
  }
}

/** Script loaded or failed: send (or, if it failed, drop) queued events. */
function settleScript() {
  isScriptSettled = true
  for (const [event, props] of queuedEvents) window.umami?.track(event, props)
  queuedEvents = []
}

/**
 * Register the route resolver and inject the analytics script once.
 * Browser-only; a no-op when the env vars are unset, during SSR/prerender,
 * or when the browser sends Do Not Track or Global Privacy Control.
 */
export function initAnalytics(routeResolver: RouteResolver) {
  resolveRoute = routeResolver
  if (isInitialized || !isActive()) return
  isInitialized = true
  if (hasPrivacySignal()) {
    isDisabled = true
    return
  }

  window[BEFORE_SEND_HOOK] = (_type, payload) =>
    sanitizeAnalyticsPayload(payload)

  const script = document.createElement("script")
  script.src = SCRIPT_URL
  script.dataset.websiteId = WEBSITE_ID
  script.dataset.domains = DOMAINS
  script.dataset.doNotTrack = "true"
  script.dataset.excludeSearch = "true"
  script.dataset.excludeHash = "true"
  script.dataset.beforeSend = BEFORE_SEND_HOOK
  // On error (e.g. an ad blocker) window.umami stays unset and events drop.
  script.addEventListener("load", settleScript)
  script.addEventListener("error", settleScript)
  document.head.appendChild(script)
}

/**
 * Send a custom event from the catalog. A no-op when analytics is not
 * active. Events fired before the script loads are queued. On the dev
 * server, events are also appended to window.__heimpathAnalyticsLog if a
 * test has created it.
 */
export function track<
  E extends AnalyticsEventName,
  P extends IAnalyticsEventProps[E] = IAnalyticsEventProps[E],
>(event: E, ...args: TrackArgs<E, P>) {
  const props = args[0] as AnalyticsProps | undefined
  // Lets E2E tests see events without a configured provider. Opt-in (the
  // test creates the array) and stripped from production builds.
  if (import.meta.env.DEV && typeof window !== "undefined") {
    window.__heimpathAnalyticsLog?.push([event, props])
  }
  if (!isActive()) return
  if (isScriptSettled) {
    window.umami?.track(event, props)
  } else if (queuedEvents.length < MAX_QUEUED_EVENTS) {
    queuedEvents.push([event, props])
  }
}
