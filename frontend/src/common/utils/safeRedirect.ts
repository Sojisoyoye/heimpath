/**
 * Safe Redirect
 * Validates the `?redirect=` target of login and signup, and keeps it across
 * the email-verification step (the verification link comes from an email and
 * cannot carry it).
 */

/******************************************************************************
                              Constants
******************************************************************************/

const STORAGE_KEY = "heimpath-post-login-redirect"
// Any origin works here: it only tells relative paths from absolute URLs
const PROBE_ORIGIN = "https://heimpath.invalid"

/******************************************************************************
                              Functions
******************************************************************************/

/**
 * The value if it is a same-origin path ("/evaluate?x=1"), otherwise
 * undefined. Rejects absolute and protocol-relative URLs ("//evil.com",
 * "/\\evil.com"), so a crafted link cannot send a user to another site after
 * login.
 */
export function safeRedirectPath(value: unknown): string | undefined {
  if (typeof value !== "string") return undefined
  if (!value.startsWith("/") || value.startsWith("//")) return undefined
  if (value.includes("\\")) return undefined
  try {
    const url = new URL(value, PROBE_ORIGIN)
    if (url.origin !== PROBE_ORIGIN) return undefined
    return `${url.pathname}${url.search}${url.hash}`
  } catch {
    return undefined
  }
}

/** Keep a validated redirect target until the next login. */
export function rememberPostLoginRedirect(value: unknown): void {
  const path = safeRedirectPath(value)
  if (!path || typeof localStorage === "undefined") return
  localStorage.setItem(STORAGE_KEY, path)
}

/** The remembered redirect target (validated again), removed on read. */
export function takePostLoginRedirect(): string | undefined {
  if (typeof localStorage === "undefined") return undefined
  const stored = localStorage.getItem(STORAGE_KEY)
  localStorage.removeItem(STORAGE_KEY)
  return safeRedirectPath(stored)
}
