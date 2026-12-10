/**
 * Cloudflare Turnstile, the bot check on signup.
 *
 * On when the build has VITE_TURNSTILE_SITE_KEY (the public site key). The
 * backend checks the token when TURNSTILE_SECRET_KEY is set; set both.
 */

/******************************************************************************
                              Types
******************************************************************************/

interface ITurnstileOptions {
  sitekey: string
  callback: (token: string) => void
  "expired-callback"?: () => void
  "error-callback"?: () => void
  appearance?: "always" | "execute" | "interaction-only"
  theme?: "auto" | "light" | "dark"
  language?: string
}

interface ITurnstile {
  render: (el: HTMLElement, options: ITurnstileOptions) => string
  reset: (widgetId?: string) => void
  remove: (widgetId: string) => void
}

declare global {
  interface Window {
    turnstile?: ITurnstile
  }
}

/******************************************************************************
                              Constants
******************************************************************************/

export const TURNSTILE_SITE_KEY =
  import.meta.env.VITE_TURNSTILE_SITE_KEY?.trim() ?? ""

/** Build-time flag: signups need the bot check (used by the policy too). */
export const IS_TURNSTILE_CONFIGURED = TURNSTILE_SITE_KEY !== ""

const SCRIPT_URL =
  "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"

let scriptPromise: Promise<ITurnstile> | null = null

/******************************************************************************
                              Functions
******************************************************************************/

/** Load Cloudflare's script once; rejects when it cannot load. */
export function loadTurnstile(): Promise<ITurnstile> {
  if (window.turnstile) return Promise.resolve(window.turnstile)
  if (scriptPromise) return scriptPromise
  scriptPromise = new Promise<ITurnstile>((resolve, reject) => {
    const script = document.createElement("script")
    script.src = SCRIPT_URL
    script.async = true
    script.onload = () => {
      if (window.turnstile) resolve(window.turnstile)
      else reject(new Error("Turnstile did not load"))
    }
    script.onerror = () => {
      scriptPromise = null
      reject(new Error("Turnstile did not load"))
    }
    document.head.appendChild(script)
  })
  return scriptPromise
}

export type { ITurnstile }
