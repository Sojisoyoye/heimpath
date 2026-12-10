/**
 * Scenario Card
 * Key figures of one ownership scenario (private or GmbH).
 */

import type { ReactNode } from "react"

import { cn, formatEur } from "@/common/utils"
import { PERCENT_FORMATTER } from "@/common/utils/formatters"
import { Separator } from "@/components/ui/separator"
import { distributionTaxOf } from "../exitTaxes"
import type { IHeadlineScenario } from "./types"

/******************************************************************************
                              Types
******************************************************************************/

interface IProps {
  title: string
  icon: ReactNode
  scenario: IHeadlineScenario
  isWinner: boolean
}

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Scenario figures, highlighted when it wins. */
function ScenarioCard(props: Readonly<IProps>) {
  const { title, icon, scenario, isWinner } = props

  return (
    <div
      className={cn(
        "space-y-3 rounded-lg border p-4",
        isWinner &&
          "border-green-300 bg-green-50/50 dark:border-green-800 dark:bg-green-950/20",
      )}
    >
      <div className="flex items-center gap-2 font-semibold">
        {icon}
        {title}
        {isWinner && (
          <span className="ml-auto rounded-full bg-green-100 px-2 py-0.5 text-xs font-medium text-green-700 dark:bg-green-900/30 dark:text-green-400">
            Better
          </span>
        )}
      </div>
      <dl className="space-y-2 text-sm">
        <div className="flex justify-between">
          <dt className="text-muted-foreground">Effective Tax Rate</dt>
          <dd className="font-medium">
            {PERCENT_FORMATTER.format(scenario.effectiveTaxRate)}
          </dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-muted-foreground">Total Net Rental Income</dt>
          <dd>{formatEur(scenario.totalNetRentalIncome)}</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-muted-foreground">Capital Gains Tax</dt>
          <dd
            className={scenario.capitalGainsTax === 0 ? "text-green-600" : ""}
          >
            {formatEur(scenario.capitalGainsTax)}
          </dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-muted-foreground">Distribution Tax</dt>
          <dd>{formatEur(distributionTaxOf(scenario))}</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-muted-foreground">Net Exit Proceeds</dt>
          <dd>{formatEur(scenario.netExitProceeds)}</dd>
        </div>
        <Separator />
        <div className="flex justify-between text-base font-semibold">
          <dt>Total Wealth</dt>
          <dd>{formatEur(scenario.totalWealth)}</dd>
        </div>
      </dl>
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { ScenarioCard }
