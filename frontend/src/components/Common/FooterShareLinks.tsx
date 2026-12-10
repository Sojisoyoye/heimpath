/**
 * Footer Share Links
 * A one-line ask to pass HeimPath on, with plain share links: copy link,
 * WhatsApp and email. No third-party scripts or tracking: WhatsApp and email
 * are ordinary links, copying uses the Clipboard API.
 *
 * Shares the current public page, or the homepage on /shared/... pages
 * (see footerShareUrl).
 */

import { useRouterState } from "@tanstack/react-router"
import { Check, Link as LinkIcon, Mail, MessageCircle } from "lucide-react"
import { useEffect, useRef, useState } from "react"
import { useTranslation } from "react-i18next"

import { footerShareUrl } from "@/common/utils/shareLinks"
import { Button } from "@/components/ui/button"
import { getLocale } from "@/i18n"
import { publicPath } from "@/i18n/routing"

/******************************************************************************
                              Constants
******************************************************************************/

const COPIED_RESET_MS = 2000
const LINK_CLASS =
  "inline-flex items-center gap-1.5 text-sm text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline"

/******************************************************************************
                              Components
******************************************************************************/

/** Copy-link button with a short "Link copied" confirmation. */
function CopyLinkButton(props: { url: string }) {
  const { t } = useTranslation()
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle")
  const resetTimer = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined,
  )

  // No state update after unmount, e.g. when the user navigates away
  useEffect(() => () => clearTimeout(resetTimer.current), [])

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(props.url)
      setState("copied")
    } catch {
      setState("failed")
    }
    clearTimeout(resetTimer.current)
    resetTimer.current = setTimeout(() => setState("idle"), COPIED_RESET_MS)
  }

  const label =
    state === "copied"
      ? t("share.copied")
      : state === "failed"
        ? t("share.copyFailed")
        : t("share.copy")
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
  const { t } = useTranslation()
  const pathname = useRouterState({ select: (s) => s.location.pathname })
  // The router path has no /de prefix: share the page in its current language.
  const url = footerShareUrl(publicPath(pathname, getLocale()))
  const shareText = t("share.text")
  const whatsappText = encodeURIComponent(`${shareText} ${url}`)
  const emailSubject = encodeURIComponent(t("share.emailSubject"))
  const emailBody = encodeURIComponent(`${shareText}\n${url}`)
  const whatsappHref = `https://wa.me/?text=${whatsappText}`
  const emailHref = `mailto:?subject=${emailSubject}&body=${emailBody}`

  return (
    <section
      aria-labelledby="footer-share-heading"
      className="flex flex-col items-center gap-3 text-center sm:flex-row sm:justify-between sm:text-left"
      data-testid="footer-share"
    >
      <p id="footer-share-heading" className="text-sm font-medium">
        {t("share.line")}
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
            {t("share.email")}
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
