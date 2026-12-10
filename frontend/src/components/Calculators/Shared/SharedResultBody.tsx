/**
 * Shared Result Body
 * Status-dependent content of a shared calculation page.
 */

import { Loader2 } from "lucide-react"

import { formatDate } from "@/common/utils"
import { LegalDisclaimer } from "@/components/Common/LegalDisclaimer"
import { SharedResultMessage } from "./SharedResultMessage"
import type { ISharedResultPageProps } from "./types"

/******************************************************************************
                              Constants
******************************************************************************/

const MESSAGES = {
  "not-found": {
    heading: "Shared calculation not found",
    message: (kind: string) =>
      `This shared ${kind} link is invalid, was turned off by its owner, or the calculation was deleted.`,
  },
  unavailable: {
    heading: "Not available",
    message: (kind: string) =>
      `Shared ${kind} results are not available right now.`,
  },
  error: {
    heading: "Could not load this calculation",
    message: (kind: string) =>
      `Something went wrong while loading this shared ${kind}. Please try again.`,
  },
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
    cta,
    summary,
  } = props

  if (status === "loading") {
    return (
      <output className="flex justify-center py-24">
        <Loader2
          aria-hidden="true"
          className="h-8 w-8 animate-spin text-muted-foreground"
        />
        <span className="sr-only">Loading shared {kindLabel}</span>
      </output>
    )
  }

  if (status !== "ready") {
    const copy = MESSAGES[status]
    return (
      <SharedResultMessage
        heading={copy.heading}
        message={copy.message(kindLabel)}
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
          Shared {kindLabel} — read-only view
          {createdAt && ` · Saved ${formatDate(createdAt)}`}
        </p>
      </div>
      {summary}
      {summary && cta}
      {props.children}
      <LegalDisclaimer variant={disclaimerVariant} />
      {!summary && cta}
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { SharedResultBody }
