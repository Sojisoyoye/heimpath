/**
 * Ownership Comparison Headline
 * Recommendation, advantage amount and side-by-side scenario cards of the
 * calculator results.
 */

import { Building2, TrendingDown, TrendingUp, User } from "lucide-react"

import { cn, formatEur } from "@/common/utils"
import { ScenarioCard } from "./ScenarioCard"
import type { IHeadlineResult } from "./types"

/******************************************************************************
                              Types
******************************************************************************/

interface IProps {
  results: IHeadlineResult
}

/******************************************************************************
                              Functions
******************************************************************************/

/**
 * Break-even note under the advantage. The break-even year only compares
 * rental cash flow, so it is shown only when the GmbH also wins on total
 * wealth at exit, and says it is before exit tax.
 */
function breakEvenNote(results: IHeadlineResult): string | null {
  if (results.gmbhAdvantageAtExit <= 0 || !results.breakevenYear) return null
  return `GmbH rental cash flow breaks even in year ${results.breakevenYear} (before exit tax)`
}

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Headline comparison of private vs. GmbH ownership. */
function OwnershipComparisonHeadline(props: Readonly<IProps>) {
  const { results } = props
  const gmbhWins = results.gmbhAdvantageAtExit > 0
  const advantage = Math.abs(results.gmbhAdvantageAtExit)
  const breakEven = breakEvenNote(results)

  return (
    <div className="space-y-6">
      {/* Recommendation banner */}
      <div
        className={cn(
          "flex items-center gap-2 rounded-lg p-3 text-sm font-medium",
          gmbhWins
            ? "bg-purple-50 text-purple-800 dark:bg-purple-950/20 dark:text-purple-300"
            : "bg-blue-50 text-blue-800 dark:bg-blue-950/20 dark:text-blue-300",
        )}
      >
        {gmbhWins ? (
          <Building2 aria-hidden="true" className="h-4 w-4 shrink-0" />
        ) : (
          <User aria-hidden="true" className="h-4 w-4 shrink-0" />
        )}
        <span>{results.recommendation}</span>
      </div>

      {/* Advantage amount */}
      <div className="text-center">
        <p className="text-sm text-muted-foreground">
          {gmbhWins ? "GmbH" : "Private"} advantage
        </p>
        <p className="flex items-center justify-center gap-1 text-2xl font-bold">
          {gmbhWins ? (
            <TrendingUp aria-hidden="true" className="h-5 w-5 text-green-600" />
          ) : (
            <TrendingDown
              aria-hidden="true"
              className="h-5 w-5 text-blue-600"
            />
          )}
          {formatEur(advantage)}
        </p>
        {breakEven && (
          <p className="mt-1 text-xs text-muted-foreground">{breakEven}</p>
        )}
      </div>

      {/* Side-by-side cards */}
      <div className="grid gap-4 sm:grid-cols-2">
        <ScenarioCard
          title="Private"
          icon={<User aria-hidden="true" className="h-4 w-4 text-blue-600" />}
          scenario={results.private}
          isWinner={!gmbhWins}
        />
        <ScenarioCard
          title="GmbH"
          icon={
            <Building2 aria-hidden="true" className="h-4 w-4 text-purple-600" />
          }
          scenario={results.gmbh}
          isWinner={gmbhWins}
        />
      </div>
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { OwnershipComparisonHeadline }
