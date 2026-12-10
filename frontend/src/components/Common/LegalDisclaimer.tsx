/**
 * Legal Disclaimer Component
 * Persistent RDG/StBerG notice for contract translations, legal content and
 * tax/financial calculator results. Intentionally not dismissible.
 */

import { Info } from "lucide-react"
import type { ReactNode } from "react"
import { useTranslation } from "react-i18next"

import type { LegalDisclaimerVariant } from "@/common/constants/legalDisclaimer"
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
  const { t } = useTranslation("disclaimer")
  const copy = {
    title: t(`variants.${variant}.title`),
    body: t(`variants.${variant}.body`),
  }
  const isCompact = layout === "compact"

  return (
    <aside
      role="note"
      aria-label={copy.title}
      data-testid="legal-disclaimer"
      data-variant={variant}
      className={cn(
        "flex gap-3 rounded-md border border-border bg-muted text-muted-foreground",
        isCompact ? "px-3 py-2 text-xs" : "px-4 py-3 text-sm",
        className,
      )}
    >
      <Info
        aria-hidden="true"
        className={cn(
          "mt-0.5 shrink-0 text-muted-foreground",
          isCompact ? "h-3.5 w-3.5" : "h-4 w-4",
        )}
      />
      <div className="space-y-1">
        {isCompact ? (
          <p>
            <strong className="font-semibold text-foreground">
              {copy.title}.
            </strong>{" "}
            {copy.body}
          </p>
        ) : (
          <>
            <p className="font-semibold text-foreground">{copy.title}</p>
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
