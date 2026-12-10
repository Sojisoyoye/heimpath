/**
 * Guidance Card Component
 * A plain reading section for journey step content: a heading, a sentence,
 * a list of terms with explanations and an optional tip, without a box.
 */

import { Link } from "@tanstack/react-router"
import type { LucideIcon } from "lucide-react"
import { ArrowRight } from "lucide-react"
import { useTranslation } from "react-i18next"
import { isPathEnabled } from "@/common/constants/features"
import { useShowGuideActions } from "./GuideActionsContext"

interface IGuidanceItem {
  /** Kept for existing call sites; icons are no longer shown. */
  icon?: LucideIcon
  label: string
  detail: string
}

interface IProps {
  title: string
  description: string
  items: IGuidanceItem[]
  tip?: string
  ctaLabel?: string
  ctaHref?: string
  ctaSearch?: Record<string, string>
}

/******************************************************************************
                              Components
******************************************************************************/

function GuidanceCard(props: Readonly<IProps>) {
  const { title, description, items, tip, ctaLabel, ctaHref, ctaSearch } = props
  const showActions = useShowGuideActions()
  const { t } = useTranslation("stepTools")

  return (
    <section className="space-y-3">
      <div className="space-y-1">
        <h3 className="text-[15px] font-semibold">{title}</h3>
        <p className="text-sm text-muted-foreground">{description}</p>
      </div>
      {items.length > 0 && (
        <dl className="space-y-3 border-l pl-4">
          {items.map((item) => (
            <div key={item.label}>
              <dt className="text-sm font-medium">{item.label}</dt>
              <dd className="text-sm text-muted-foreground">{item.detail}</dd>
            </div>
          ))}
        </dl>
      )}
      {tip && (
        <p className="text-sm text-muted-foreground">
          <span className="font-medium text-foreground">
            {t("guidance.tip")}
          </span>
          {tip}
        </p>
      )}
      {showActions && ctaLabel && ctaHref && isPathEnabled(ctaHref) && (
        <Link
          to={ctaHref}
          search={ctaSearch}
          className="inline-flex items-center gap-1.5 text-sm font-medium underline-offset-4 hover:underline"
        >
          {ctaLabel}
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      )}
    </section>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { GuidanceCard }
export type { IGuidanceItem }
