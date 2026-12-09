/**
 * Legal Disclaimer Component
 * Persistent RDG/StBerG notice for contract translations, legal content and
 * tax/financial calculator results. Intentionally not dismissible.
 */

import { Info } from "lucide-react"
import type { ReactNode } from "react"

import {
  LEGAL_DISCLAIMER_COPY,
  type LegalDisclaimerVariant,
} from "@/common/constants/legalDisclaimer"
import { cn } from "@/lib/utils"

/******************************************************************************
                              Types
******************************************************************************/

interface IProps {
  variant: LegalDisclaimerVariant
  layout?: "compact" | "full"
  className?: string
  /** Optional view-specific caveats rendered below the standard copy. */
  children?: ReactNode
}

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Non-dismissible legal/tax advice disclaimer. */
function LegalDisclaimer(props: Readonly<IProps>) {
  const { variant, layout = "full", className, children } = props
  const copy = LEGAL_DISCLAIMER_COPY[variant]
  const isCompact = layout === "compact"

  return (
    <aside
      role="note"
      aria-label={copy.title}
      data-testid="legal-disclaimer"
      data-variant={variant}
      className={cn(
        "flex gap-3 rounded-md border border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-800/40 dark:bg-amber-950/20 dark:text-amber-200",
        isCompact ? "px-3 py-2 text-xs" : "px-4 py-3 text-sm",
        className,
      )}
    >
      <Info
        aria-hidden="true"
        className={cn("mt-0.5 shrink-0", isCompact ? "h-3.5 w-3.5" : "h-4 w-4")}
      />
      <div className="space-y-1">
        {isCompact ? (
          <p>
            <strong className="font-semibold">{copy.title}.</strong> {copy.body}
          </p>
        ) : (
          <>
            <p className="font-semibold">{copy.title}</p>
            <p>{copy.body}</p>
          </>
        )}
        {children != null && children !== false && (
          <div className="text-xs opacity-90">{children}</div>
        )}
      </div>
    </aside>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { LegalDisclaimer }
