/**
 * "Your properties" on mobile: the same data as stacked rows with hairlines,
 * the monthly figure top right.
 */

import { Link } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { cn, formatMoney } from "@/common/utils"
import type { PropertyEvaluationSummary } from "@/models/propertyEvaluation"
import { savedEvaluationLink } from "./evaluationLink"
import {
  cashText,
  flagSummary,
  flatTitle,
  isTopUp,
  monthlyText,
  yieldText,
} from "./propertyRow"
import { RiskDot } from "./RiskDot"

interface IProps {
  evaluations: PropertyEvaluationSummary[]
}

/******************************************************************************
                              Components
******************************************************************************/

/** One stacked row linking to the saved evaluation. */
function PropertyItem(props: Readonly<{ ev: PropertyEvaluationSummary }>) {
  const { ev } = props
  const { t } = useTranslation("dashboard")
  const flags = flagSummary(ev)

  return (
    <li className="border-b">
      <Link
        {...savedEvaluationLink(ev.id)}
        className="block py-4 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
        data-testid="property-item"
      >
        <span className="flex items-baseline justify-between gap-3">
          <span className="min-w-0 font-medium">{flatTitle(ev)}</span>
          <span
            className={cn(
              "shrink-0 tabular-nums text-[17px] font-medium",
              isTopUp(ev) && "text-destructive",
            )}
          >
            {t("row.perMonth", { amount: monthlyText(ev) })}
          </span>
        </span>
        <span className="tabular-nums mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-muted-foreground">
          <span>{formatMoney(ev.purchasePrice)}</span>
          <span>{t("row.cash", { amount: cashText(ev) })}</span>
          <span>{t("row.yield", { value: yieldText(ev) })}</span>
          <span>
            {flags.high > 0 && <RiskDot />}
            {flags.text}
            {flags.hiddenText && `, ${flags.hiddenText}`}
          </span>
        </span>
      </Link>
    </li>
  )
}

/** Default component. Mobile list of saved evaluations (hidden from md). */
function PropertyList(props: Readonly<IProps>) {
  const { t } = useTranslation("dashboard")
  return (
    <ul
      className="border-t md:hidden"
      aria-label={t("title")}
      data-testid="properties-list"
    >
      {props.evaluations.map((ev) => (
        <PropertyItem key={ev.id} ev={ev} />
      ))}
    </ul>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { PropertyList }
