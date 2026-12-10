/**
 * Turnstile Widget
 * Cloudflare's bot check on the signup form. Usually invisible: it only shows
 * a checkbox when Cloudflare needs the visitor to confirm they are human.
 */

import { useEffect, useRef } from "react"

import { getLocale } from "@/i18n/locales"
import { loadTurnstile, TURNSTILE_SITE_KEY } from "@/lib/turnstile"

/******************************************************************************
                              Types
******************************************************************************/

interface IProps {
  /** Called with a fresh token, or null when it expired or failed. */
  onToken: (token: string | null) => void
  /** Called when Cloudflare's script cannot load (e.g. a blocker). */
  onUnavailable?: () => void
  /** Change to get a new token (a token can be used once). */
  resetKey: number
}

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Renders the Turnstile check and reports its token. */
function TurnstileWidget(props: Readonly<IProps>) {
  const { onToken, onUnavailable, resetKey } = props
  const containerRef = useRef<HTMLDivElement>(null)
  const widgetIdRef = useRef<string | null>(null)
  const callbacksRef = useRef({ onToken, onUnavailable })
  callbacksRef.current = { onToken, onUnavailable }

  useEffect(() => {
    let cancelled = false
    loadTurnstile()
      .then((turnstile) => {
        if (cancelled || !containerRef.current) return
        widgetIdRef.current = turnstile.render(containerRef.current, {
          sitekey: TURNSTILE_SITE_KEY,
          appearance: "interaction-only",
          theme: "auto",
          language: getLocale(),
          callback: (token) => callbacksRef.current.onToken(token),
          "expired-callback": () => callbacksRef.current.onToken(null),
          "error-callback": () => callbacksRef.current.onToken(null),
        })
      })
      .catch(() => {
        if (!cancelled) callbacksRef.current.onUnavailable?.()
      })
    return () => {
      cancelled = true
      if (widgetIdRef.current && window.turnstile) {
        window.turnstile.remove(widgetIdRef.current)
      }
      widgetIdRef.current = null
    }
  }, [])

  useEffect(() => {
    if (resetKey === 0 || !widgetIdRef.current || !window.turnstile) return
    callbacksRef.current.onToken(null)
    window.turnstile.reset(widgetIdRef.current)
  }, [resetKey])

  return <div ref={containerRef} data-testid="turnstile-widget" />
}

/******************************************************************************
                              Export
******************************************************************************/

export { TurnstileWidget }
