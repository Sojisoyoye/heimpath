/**
 * Shared result page types.
 */

import type { ReactNode } from "react"

import type { LegalDisclaimerVariant } from "@/common/constants/legalDisclaimer"

export type SharedResultStatus =
  | "loading"
  | "not-found"
  | "unavailable"
  | "error"
  | "ready"

/** States that show a message instead of the result. */
export type SharedResultMessageStatus = "not-found" | "unavailable" | "error"

/** Heading and text of a message state. */
export interface ISharedResultMessageCopy {
  heading: string
  message: string
}

export interface ISharedResultPageProps {
  status: SharedResultStatus
  /** Page heading, e.g. the saved calculation's name. */
  title: string
  /** Kind of calculation, e.g. "hidden cost calculation". */
  kindLabel: string
  createdAt?: string
  disclaimerVariant: LegalDisclaimerVariant
  /** View-specific caveat shown inside the legal disclaimer. */
  disclaimerNote?: ReactNode
  /** Replaces the default (calculation) copy of a message state. */
  messages?: Partial<
    Record<SharedResultMessageStatus, ISharedResultMessageCopy>
  >
  cta: ReactNode
  /** Verdict shown right below the heading; the CTA follows it. */
  summary?: ReactNode
  /** Retry loading after a network or server error. */
  onRetry?: () => void
  children?: ReactNode
}
