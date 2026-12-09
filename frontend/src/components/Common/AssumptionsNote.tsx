/**
 * Assumptions Note
 * Neutral, calculator-specific caveats (inputs, exclusions, data sources).
 * The RDG/StBerG advice disclaimer itself is rendered once per view by
 * <LegalDisclaimer /> — do not repeat "consult a professional" copy here.
 */

import type { ReactNode } from "react"

import { cn } from "@/lib/utils"

/******************************************************************************
                              Types
******************************************************************************/

interface IProps {
  children: ReactNode
  className?: string
}

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Muted note listing a calculator's assumptions. */
function AssumptionsNote(props: Readonly<IProps>) {
  const { children, className } = props

  return (
    <div
      role="note"
      aria-label="Assumptions"
      className={cn(
        "rounded-md border border-dashed bg-muted/40 px-4 py-3 text-xs text-muted-foreground",
        className,
      )}
    >
      <span className="font-medium text-foreground">Assumptions:</span>{" "}
      {children}
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { AssumptionsNote }
