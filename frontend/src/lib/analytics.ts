/**
 * Cookieless product analytics behind a provider-agnostic API (task #313).
 *
 * The provider is Umami Cloud (EU region). Call sites only use `track()` and
 * the event catalog in `@/common/constants/analyticsEvents`, so the provider
 * can be swapped (e.g. self-hosted Umami or Plausible) by changing this file.
 *
 * Everything is a no-op unless both VITE_UMAMI_WEBSITE_ID and
 * VITE_UMAMI_SCRIPT_URL are set at build time, and nothing runs on the server
 * (Vite SSR prerender): the script is only injected from `initAnalytics()`,
 * which `main.tsx` calls in the browser.
 *
 * Privacy:
 * - Umami sets no cookies and stores nothing on the device.
 * - Browsers sending Do Not Track are not tracked (data-do-not-track).
 * - Only the hosts in VITE_UMAMI_DOMAINS (default: the production host) are
 *   tracked, so staging and preview deployments send nothing by default.
 * - Query strings and hashes are dropped (they can carry tokens), and IDs in
 *   paths (share IDs, record IDs) are replaced with placeholders before any
 *   payload leaves the browser.
 *
 * Pageviews: Umami's tracker hooks history.pushState/replaceState and
 * popstate, which is how TanStack Router navigates, so SPA pageviews are
 * tracked automatically; no router listener is needed.
 */

import type {
  AnalyticsEventName,
  IAnalyticsEventProps,
} from "@/common/constants/analyticsEvents"

/******************************************************************************
                              Types
******************************************************************************/

type AnalyticsProps = Record<string, string | number | boolean>

export type TrackArgs<E extends AnalyticsEventName> =
  IAnalyticsEventProps[E] extends undefined ? [] : [IAnalyticsEventProps[E]]

type UmamiPayload = Record<string, unknown> & {
  url?: unknown
  referrer?: unknown
}

interface IUmamiTracker {
  track: (event: string, data?: AnalyticsProps) => void
}

declare global {
  interface Window {
    umami?: IUmamiTracker
    heimpathAnalyticsBeforeSend?: (
      type: string,
      payload: UmamiPayload,
    ) => UmamiPayload
  }
}

/******************************************************************************
                              Constants
******************************************************************************/

const WEBSITE_ID = import.meta.env.VITE_UMAMI_WEBSITE_ID?.trim() ?? ""
// TODO(founder): the Umami Cloud EU script host could not be verified from
// the docs, so there is no default. Copy the script URL from the tracking code
// in the Umami dashboard (Settings > Websites > Tracking code).
const SCRIPT_URL = import.meta.env.VITE_UMAMI_SCRIPT_URL?.trim() ?? ""
const PRODUCTION_HOST = "heimpath.com"
const DOMAINS = import.meta.env.VITE_UMAMI_DOMAINS?.trim() || PRODUCTION_HOST

const BEFORE_SEND_HOOK = "heimpathAnalyticsBeforeSend"
const MAX_QUEUED_EVENTS = 20

// Routes whose path segments hold record or share IDs. Public content slugs
// (articles, glossary, laws) are kept: they identify pages, not people.
const REDACTED_PATHS: ReadonlyArray<[RegExp, string]> = [
  [/^\/shared\/evaluation\/[^/]+/, "/shared/evaluation/:shareId"],
  [/^\/journeys\/(?!new(?:\/|$))[^/]+/, "/journeys/:journeyId"],
  [/^\/portfolio\/[^/]+/, "/portfolio/:propertyId"],
  [/^\/documents\/[^/]+/, "/documents/:documentId"],
  [/^\/professionals\/[^/]+/, "/professionals/:professionalId"],
]
const UUID_SEGMENT =
  /\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}(?=\/|$)/gi

/******************************************************************************
                              State
******************************************************************************/

let isInitialized = false
let isScriptSettled = false
let queuedEvents: Array<[string, AnalyticsProps | undefined]> = []

/******************************************************************************
                              Functions
******************************************************************************/

function isConfigured(): boolean {
  return typeof window !== "undefined" && !!WEBSITE_ID && !!SCRIPT_URL
}

/** Replace IDs in a path with placeholders. */
function redactPath(pathname: string): string {
  const path = REDACTED_PATHS.reduce(
    (current, [pattern, placeholder]) => current.replace(pattern, placeholder),
    pathname,
  )
  return path.replace(UUID_SEGMENT, "/:id")
}

/** Page URL without query string, hash or IDs. */
function sanitizeUrl(raw: unknown): unknown {
  if (typeof raw !== "string" || !raw) return raw
  try {
    const url = new URL(raw, window.location.origin)
    return `${url.origin}${redactPath(url.pathname)}`
  } catch {
    return ""
  }
}

/**
 * Same-origin referrers arrive as a path (Umami strips the origin) and are
 * redacted like page URLs; external referrers are reduced to their origin.
 */
function sanitizeReferrer(raw: unknown): unknown {
  if (typeof raw !== "string" || !raw) return raw
  if (raw.startsWith("/")) return redactPath(raw.split(/[?#]/)[0])
  try {
    return new URL(raw).origin
  } catch {
    return ""
  }
}

function beforeSend(_type: string, payload: UmamiPayload): UmamiPayload {
  return {
    ...payload,
    url: sanitizeUrl(payload.url),
    referrer: sanitizeReferrer(payload.referrer),
  }
}

/** Script loaded or failed: send (or, if it failed, drop) queued events. */
function settleScript() {
  isScriptSettled = true
  for (const [event, props] of queuedEvents) window.umami?.track(event, props)
  queuedEvents = []
}

/**
 * Inject the analytics script once. Browser-only; a no-op when the env vars
 * are unset or when called during SSR/prerender.
 */
export function initAnalytics() {
  if (isInitialized || !isConfigured()) return
  isInitialized = true

  window[BEFORE_SEND_HOOK] = beforeSend

  const script = document.createElement("script")
  script.src = SCRIPT_URL
  script.defer = true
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
 * configured. Events fired before the script loads are queued.
 */
export function track<E extends AnalyticsEventName>(
  event: E,
  ...args: TrackArgs<E>
) {
  if (!isConfigured()) return
  const props = args[0] as AnalyticsProps | undefined
  if (isScriptSettled) {
    window.umami?.track(event, props)
  } else if (queuedEvents.length < MAX_QUEUED_EVENTS) {
    queuedEvents.push([event, props])
  }
}
