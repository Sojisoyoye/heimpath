/**
 * Ownership Comparison Headline
 * Recommendation, advantage amount and side-by-side scenario cards of the
 * calculator results.
 */

import type { TFunction } from "i18next"
import { Building2, TrendingDown, TrendingUp, User } from "lucide-react"
import { useTranslation } from "react-i18next"

import { formatEur } from "@/common/utils"
import { recommendationText } from "../recommendation"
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
function breakEvenNote(
  t: TFunction<"ownership">,
  results: IHeadlineResult,
): string | null {
  if (results.gmbhAdvantageAtExit <= 0 || !results.breakevenYear) return null
  return t("headline.breakEven", { year: results.breakevenYear })
}

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Headline comparison of private vs. GmbH ownership. */
function OwnershipComparisonHeadline(props: Readonly<IProps>) {
  const { results } = props
  const { t } = useTranslation("ownership")
  const gmbhWins = results.gmbhAdvantageAtExit > 0
  const advantage = Math.abs(results.gmbhAdvantageAtExit)
  const breakEven = breakEvenNote(t, results)

  return (
    <div className="space-y-6">
      {/* Recommendation banner */}
      <div className="flex items-center gap-2 rounded-lg bg-muted p-3 text-sm font-medium text-foreground">
        {gmbhWins ? (
          <Building2 aria-hidden="true" className="h-4 w-4 shrink-0" />
        ) : (
          <User aria-hidden="true" className="h-4 w-4 shrink-0" />
        )}
        <span>{recommendationText(t, results.recommendation)}</span>
      </div>

      {/* Advantage amount */}
      <div className="text-center">
        <p className="text-sm text-muted-foreground">
          {gmbhWins
            ? t("headline.gmbhAdvantage")
            : t("headline.privateAdvantage")}
        </p>
        <p className="flex items-center justify-center gap-1 text-2xl font-bold">
          {gmbhWins ? (
            <TrendingUp
              aria-hidden="true"
              className="h-5 w-5 text-foreground"
            />
          ) : (
            <TrendingDown
              aria-hidden="true"
              className="h-5 w-5 text-foreground"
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
          title={t("labels.private")}
          icon={
            <User
              aria-hidden="true"
              className="h-4 w-4 text-muted-foreground"
            />
          }
          scenario={results.private}
          isWinner={!gmbhWins}
        />
        <ScenarioCard
          title="GmbH"
          icon={
            <Building2
              aria-hidden="true"
              className="h-4 w-4 text-muted-foreground"
            />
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
