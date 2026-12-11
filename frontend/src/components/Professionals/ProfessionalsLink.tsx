/**
 * Professionals Link
 * A short line under a result that points to the matching professionals,
 * pre-filtered by type. Renders nothing while the directory is switched off.
 */

import { Link } from "@tanstack/react-router"
import { ArrowRight } from "lucide-react"
import { useTranslation } from "react-i18next"

import { FEATURES } from "@/common/constants/features"
import { cn } from "@/common/utils"
import type { ProfessionalType } from "@/models/professional"

type ProfessionalsTopic = "tax" | "tenancy" | "contract"

interface IProps {
  /** What the reader may want help with; picks the copy and the type. */
  topic: ProfessionalsTopic
  className?: string
}

/******************************************************************************
                              Constants
******************************************************************************/

const TOPIC_TYPES: Record<ProfessionalsTopic, ProfessionalType> = {
  tax: "tax_advisor",
  tenancy: "lawyer",
  contract: "lawyer",
}

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. "Want a second opinion? Find a …" line. */
function ProfessionalsLink(props: Readonly<IProps>) {
  const { topic, className } = props
  const { t } = useTranslation("common")

  if (!FEATURES.professionals) return null

  return (
    <p
      className={cn("text-sm text-muted-foreground", className)}
      data-testid={`professionals-link-${topic}`}
    >
      {t(`professionalsLink.${topic}.hint`)}{" "}
      <Link
        to="/professionals"
        search={{ type: TOPIC_TYPES[topic] }}
        className="inline-flex items-center gap-1 font-medium text-foreground underline underline-offset-4 hover:text-primary"
      >
        {t(`professionalsLink.${topic}.link`)}
        <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
      </Link>
    </p>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { ProfessionalsLink }
export type { ProfessionalsTopic }
