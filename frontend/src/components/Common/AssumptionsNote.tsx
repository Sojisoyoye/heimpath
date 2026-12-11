/**
 * Assumptions Note
 * Neutral, calculator-specific caveats (inputs, exclusions, data sources).
 * The RDG/StBerG advice disclaimer itself is rendered once per view by
 * <LegalDisclaimer /> — do not repeat "consult a professional" copy here.
 */

import type { ReactNode } from "react"
import { useTranslation } from "react-i18next"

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
  const { t } = useTranslation("common")

  return (
    <div
      role="note"
      aria-label={t("assumptions.label")}
      className={cn("text-xs text-muted-foreground", className)}
    >
      <span className="font-medium text-foreground">
        {t("assumptions.prefix")}
      </span>{" "}
      {children}
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { AssumptionsNote }
