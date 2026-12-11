/**
 * Shared Result Body
 * Status-dependent content of a shared calculation page.
 */

import { Loader2 } from "lucide-react"
import { useTranslation } from "react-i18next"

import { formatDate } from "@/common/utils"
import { LegalDisclaimer } from "@/components/Common/LegalDisclaimer"
import { SharedResultMessage } from "./SharedResultMessage"
import type { ISharedResultPageProps } from "./types"

/******************************************************************************
                              Constants
******************************************************************************/

/** Message keys per state (common.shared in calculators.json). */
const MESSAGE_KEYS = {
  "not-found": "notFound",
  unavailable: "unavailable",
  error: "error",
} as const

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Loading, message or the shared result. */
function SharedResultBody(props: Readonly<ISharedResultPageProps>) {
  const {
    status,
    title,
    kindLabel,
    createdAt,
    disclaimerVariant,
    disclaimerNote,
    cta,
    summary,
    messages,
  } = props
  const { t } = useTranslation("calculators")

  if (status === "loading") {
    return (
      <output className="flex justify-center py-24">
        <Loader2
          aria-hidden="true"
          className="h-8 w-8 animate-spin text-muted-foreground"
        />
        <span className="sr-only">
          {t("common.shared.loading", { kind: kindLabel })}
        </span>
      </output>
    )
  }

  if (status !== "ready") {
    const key = MESSAGE_KEYS[status]
    const copy = messages?.[status]
    return (
      <SharedResultMessage
        heading={copy?.heading ?? t(`common.shared.${key}Heading`)}
        message={
          copy?.message ?? t(`common.shared.${key}Message`, { kind: kindLabel })
        }
        cta={cta}
        onRetry={status === "error" ? props.onRetry : undefined}
      />
    )
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold sm:text-2xl">{title}</h1>
        <p className="text-sm text-muted-foreground">
          {t("common.shared.readOnly", { kind: kindLabel })}
          {createdAt &&
            t("common.shared.savedOn", { date: formatDate(createdAt) })}
        </p>
      </div>
      {summary}
      {summary && cta}
      {props.children}
      <LegalDisclaimer variant={disclaimerVariant}>
        {disclaimerNote}
      </LegalDisclaimer>
      {!summary && cta}
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { SharedResultBody }
