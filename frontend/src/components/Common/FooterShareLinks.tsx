/**
 * Footer Share Links
 * A one-line ask to pass HeimPath on, with plain share links: copy link,
 * WhatsApp and email. No third-party scripts or tracking: WhatsApp and email
 * are ordinary links, copying uses the Clipboard API.
 *
 * Shares the current public page. On /shared/... pages it shares the
 * homepage instead, so a private share link is not passed further by
 * accident.
 */

import { useRouterState } from "@tanstack/react-router"
import { Check, Link as LinkIcon, Mail, MessageCircle } from "lucide-react"
import { useState } from "react"

import { SITE_URL } from "@/common/seo"
import { Button } from "@/components/ui/button"

/******************************************************************************
                              Constants
******************************************************************************/

const SHARE_LINE = "Know someone buying a flat in Germany? Send them HeimPath."
const SHARE_TEXT =
  "HeimPath helps you check if a flat in Germany is worth buying:"
const EMAIL_SUBJECT = "Buying a flat in Germany? Have a look at HeimPath"
const COPIED_RESET_MS = 2000
const LINK_CLASS =
  "inline-flex items-center gap-1.5 text-sm text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline"

/******************************************************************************
                              Functions
******************************************************************************/

/** Public URL to share for a path: the homepage for shared results. */
export function shareUrlForPath(pathname: string): string {
  if (pathname.startsWith("/shared/")) return `${SITE_URL}/`
  const path = pathname.replace(/\/+$/, "")
  return `${SITE_URL}${path || "/"}`
}

/******************************************************************************
                              Components
******************************************************************************/

/** Copy-link button with a short "Link copied" confirmation. */
function CopyLinkButton(props: { url: string }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle")

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(props.url)
      setState("copied")
    } catch {
      setState("failed")
    }
    globalThis.setTimeout(() => setState("idle"), COPIED_RESET_MS)
  }

  const label =
    state === "copied"
      ? "Link copied"
      : state === "failed"
        ? "Could not copy"
        : "Copy link"
  const Icon = state === "copied" ? Check : LinkIcon

  return (
    <Button
      variant="link"
      className="h-auto p-0 font-normal text-muted-foreground hover:text-foreground"
      onClick={handleCopy}
    >
      <Icon aria-hidden="true" className="h-4 w-4" />
      <span aria-live="polite">{label}</span>
    </Button>
  )
}

/** Default component. Share line and links for the public footer. */
function FooterShareLinks() {
  const pathname = useRouterState({ select: (s) => s.location.pathname })
  const url = shareUrlForPath(pathname)
  const whatsappHref = `https://wa.me/?text=${encodeURIComponent(`${SHARE_TEXT} ${url}`)}`
  const emailHref = `mailto:?subject=${encodeURIComponent(EMAIL_SUBJECT)}&body=${encodeURIComponent(`${SHARE_TEXT}\n${url}`)}`

  return (
    <section
      aria-labelledby="footer-share-heading"
      className="flex flex-col items-center gap-3 text-center sm:flex-row sm:justify-between sm:text-left"
      data-testid="footer-share"
    >
      <p id="footer-share-heading" className="text-sm font-medium">
        {SHARE_LINE}
      </p>
      <ul className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2">
        <li>
          <CopyLinkButton url={url} />
        </li>
        <li>
          <a
            className={LINK_CLASS}
            href={whatsappHref}
            rel="noopener noreferrer"
            target="_blank"
          >
            <MessageCircle aria-hidden="true" className="h-4 w-4" />
            WhatsApp
          </a>
        </li>
        <li>
          <a className={LINK_CLASS} href={emailHref}>
            <Mail aria-hidden="true" className="h-4 w-4" />
            Email
          </a>
        </li>
      </ul>
    </section>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { FooterShareLinks }
