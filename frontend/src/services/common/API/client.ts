/**
 * API Client wrapper
 * Provides a consistent interface for API calls with auth state handling
 */

import { OpenAPI } from "@/client"
import { getLocale } from "@/i18n/locales"

/**
 * Headers sent with every API call. Accept-Language carries the app's current
 * language, so the API answers in it (e.g. buying-plan steps, task #323).
 * A resolver, so each request reads the language at the time it is sent.
 */
export function apiHeaders(): Promise<Record<string, string>> {
  return Promise.resolve({
    "Accept-Language": getLocale(),
    "X-Requested-With": "XMLHttpRequest",
  })
}

/**
 * Initialize the API client with the base URL.
 * Auth is handled via HttpOnly cookies — no token is stored in JS memory.
 * withCredentials is enabled so the browser sends cookies on every request.
 *
 * In development the Vite dev server proxies /api/... to the backend, so we
 * use an empty base (relative URLs) to keep cookies on the same origin
 * (localhost).  In production there is no Vite proxy, so the full backend URL
 * is used directly.
 */
export function initializeApiClient() {
  // Use VITE_API_URL as the base when set (production/staging on Vercel).
  // The backend sets SameSite=Lax (configurable via COOKIE_SAMESITE) and
  // Domain=.heimpath.com so cookies work across frontend/API subdomains and
  // logged_in=1 is readable via document.cookie. In local dev VITE_API_URL is
  // unset so relative URLs go through the Vite proxy (see vite.config.ts).
  OpenAPI.BASE = import.meta.env.VITE_API_URL ?? ""
  OpenAPI.WITH_CREDENTIALS = true
  OpenAPI.HEADERS = apiHeaders
}

/**
 * Check if user is authenticated using the JS-readable `logged_in` indicator
 * cookie set by the server on login.  This is intentionally synchronous so it
 * can be called from TanStack Router's `beforeLoad`.
 */
export function isAuthenticated(): boolean {
  return document.cookie.split(";").some((c) => c.trim() === "logged_in=1")
}
