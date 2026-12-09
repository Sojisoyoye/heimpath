/**
 * Shared Result Page
 * Public shell for a read-only shared calculation: marketing header/footer,
 * loading / not-found / unavailable states, legal disclaimer and sign-up CTA.
 */

import { Link } from "@tanstack/react-router"
import { AlertCircle, Loader2 } from "lucide-react"
import type { ReactNode } from "react"

import type { LegalDisclaimerVariant } from "@/common/constants/legalDisclaimer"
import { formatDate } from "@/common/utils"
import { LegalDisclaimer } from "@/components/Common/LegalDisclaimer"
import { LandingFooter } from "@/components/Landing/LandingFooter"
import { LandingHeader } from "@/components/Landing/LandingHeader"
import { Button } from "@/components/ui/button"

/******************************************************************************
                              Types
******************************************************************************/

export type SharedResultStatus =
  | "loading"
  | "not-found"
  | "unavailable"
  | "ready"

interface IProps {
  status: SharedResultStatus
  /** Page heading, e.g. the saved calculation's name. */
  title: string
  /** Kind of calculation, e.g. "hidden cost calculation". */
  kindLabel: string
  createdAt?: string
  disclaimerVariant: LegalDisclaimerVariant
  cta: ReactNode
  children?: ReactNode
}

/******************************************************************************
                              Constants
******************************************************************************/

const MESSAGES: Record<"not-found" | "unavailable", (kind: string) => string> =
  {
    "not-found": (kind) =>
      `This shared ${kind} link is invalid or the calculation was deleted.`,
    unavailable: (kind) =>
      `Shared ${kind} results are not available right now.`,
  }

/******************************************************************************
                              Components
******************************************************************************/

/** Centered message for the not-found and unavailable states. */
function SharedResultMessage(props: {
  heading: string
  message: string
  cta: ReactNode
}) {
  const { heading, message, cta } = props

  return (
    <div className="space-y-8">
      <div className="space-y-4 py-12 text-center">
        <AlertCircle
          aria-hidden="true"
          className="mx-auto h-12 w-12 text-muted-foreground"
        />
        <h1 className="text-xl font-semibold">{heading}</h1>
        <p className="text-muted-foreground">{message}</p>
        <Button variant="outline" asChild>
          <Link to="/">Go to Home</Link>
        </Button>
      </div>
      {cta}
    </div>
  )
}

/** Status-dependent page body. */
function SharedResultBody(props: Readonly<IProps>) {
  const { status, title, kindLabel, createdAt, disclaimerVariant, cta } = props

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
    return (
      <SharedResultMessage
        heading={
          status === "not-found"
            ? "Shared calculation not found"
            : "Not available"
        }
        message={MESSAGES[status](kindLabel)}
        cta={cta}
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
      {props.children}
      <LegalDisclaimer variant={disclaimerVariant} />
      {cta}
    </div>
  )
}

/** Default component. Public page frame for a shared calculation. */
function SharedResultPage(props: Readonly<IProps>) {
  return (
    <div className="flex min-h-svh flex-col bg-background">
      <LandingHeader />
      <main className="flex-1">
        <div className="mx-auto max-w-5xl p-6 md:p-8">
          <SharedResultBody {...props} />
        </div>
      </main>
      <LandingFooter />
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { SharedResultPage }
