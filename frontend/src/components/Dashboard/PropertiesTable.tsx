/**
 * "Your properties" on desktop: one hairline table, figures right-aligned and
 * tabular, the monthly result after tax as the hero column. Each row opens
 * the saved evaluation.
 */

import { Link } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { cn, formatMoney } from "@/common/utils"
import type { PropertyEvaluationSummary } from "@/models/propertyEvaluation"
import { savedEvaluationLink } from "./evaluationLink"
import {
  cashText,
  flagSummary,
  flatMeta,
  flatTitle,
  isTopUp,
  monthlyText,
  monthlyVerdict,
  yieldText,
} from "./propertyRow"
import { RiskDot } from "./RiskDot"

interface IProps {
  evaluations: PropertyEvaluationSummary[]
}

/******************************************************************************
                              Constants
******************************************************************************/

/** Column header keys in dashboard.json (columns.*), after the apartment column. */
const COLUMNS = ["price", "cash", "monthly", "yield", "toCheck"] as const

const TH =
  "whitespace-nowrap px-3 pb-2.5 text-right text-xs font-medium text-ink-3"
const TD = "whitespace-nowrap px-3 py-[18px] text-right align-top"

/******************************************************************************
                              Components
******************************************************************************/

/** One table row; the apartment's name is a link stretched over the whole row. */
function PropertyRow(props: Readonly<{ ev: PropertyEvaluationSummary }>) {
  const { ev } = props
  const flags = flagSummary(ev)
  const topUp = isTopUp(ev)

  return (
    <tr
      className="relative border-b transition-colors hover:bg-muted focus-within:bg-muted"
      data-testid="property-row"
    >
      <td className="py-[18px] pr-3 align-top">
        <Link
          {...savedEvaluationLink(ev.id)}
          className="font-medium after:absolute after:inset-0 after:content-[''] focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-ring"
        >
          {flatTitle(ev)}
        </Link>
        <div className="mt-0.5 text-[13px] text-ink-3">{flatMeta(ev)}</div>
      </td>
      <td className={TD}>{formatMoney(ev.purchasePrice)}</td>
      <td className={TD}>{cashText(ev)}</td>
      <td className={TD}>
        <div
          className={cn("text-[17px] font-medium", topUp && "text-destructive")}
        >
          {monthlyText(ev)}
        </div>
        <div className="mt-0.5 text-[13px] text-muted-foreground">
          {monthlyVerdict(ev)}
        </div>
      </td>
      <td className={TD}>{yieldText(ev)}</td>
      <td className={cn(TD, "pr-0 text-sm")}>
        <div className={cn(flags.high === 0 && "text-muted-foreground")}>
          {flags.high > 0 && <RiskDot />}
          {flags.text}
        </div>
        {flags.hiddenText && (
          <div className="mt-0.5 text-[13px] text-ink-3">
            {flags.hiddenText}
          </div>
        )}
      </td>
    </tr>
  )
}

/** Default component. Desktop table of saved evaluations (hidden below md). */
function PropertiesTable(props: Readonly<IProps>) {
  const { t } = useTranslation("dashboard")
  return (
    <table
      className="tabular-nums hidden w-full border-collapse text-[15px] md:table"
      aria-label={t("title")}
      data-testid="properties-table"
    >
      <thead>
        <tr className="border-b">
          <th scope="col" className={cn(TH, "pl-0 text-left")}>
            {t("columns.flat")}
          </th>
          {COLUMNS.map((col, i) => (
            <th
              key={col}
              scope="col"
              className={cn(TH, i === COLUMNS.length - 1 && "pr-0")}
            >
              {t(`columns.${col}`)}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {props.evaluations.map((ev) => (
          <PropertyRow key={ev.id} ev={ev} />
        ))}
      </tbody>
    </table>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { PropertiesTable }
