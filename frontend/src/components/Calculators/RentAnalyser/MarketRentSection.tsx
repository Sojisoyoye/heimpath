/**
 * Market Rent Section — Section 1 of Rent Analyser
 * Live rent estimate based on Mietspiegel data for any German postcode.
 */

import { Link } from "@tanstack/react-router"
import { ArrowRight } from "lucide-react"
import { useTranslation } from "react-i18next"
import { GERMAN_STATES } from "@/common/constants"
import {
  ANALYTICS_CALCULATORS,
  ANALYTICS_EVENTS,
} from "@/common/constants/analyticsEvents"
import { cn } from "@/common/utils"
import {
  EUR_FORMATTER_0,
  EUR_FORMATTER_2,
  formatDay,
} from "@/common/utils/formatters"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { useRentEstimate } from "@/hooks/queries/useCalculatorQueries"
import useTrackOnFirstChange from "@/hooks/useTrackOnFirstChange"
import {
  CalculatorEmptyState,
  CalculatorNote,
  KeyNumberStrip,
  ResultRows,
} from "../common/CalculatorLayout"
import { FormRow } from "../common/FormRow"

// ***************************************************************************
//                              Types
// ***************************************************************************

interface IProps {
  postcode: string
  onPostcodeChange: (v: string) => void
  sizeSqm: string
  onSizeSqmChange: (v: string) => void
  buildingYear: string
  onBuildingYearChange: (v: string) => void
}

// ***************************************************************************
//                              Constants
// ***************************************************************************

const CURRENCY_PER_SQM = EUR_FORMATTER_2

const CURRENCY_0 = EUR_FORMATTER_0

const STATE_NAME_BY_CODE: Record<string, string> = Object.fromEntries(
  GERMAN_STATES.map((s) => [s.code, s.name]),
)

// ***************************************************************************
//                              Main Component
// ***************************************************************************

function MarketRentSection(props: Readonly<IProps>) {
  const {
    postcode,
    onPostcodeChange,
    sizeSqm,
    onSizeSqmChange,
    buildingYear,
    onBuildingYearChange,
  } = props
  const { t } = useTranslation("calculators")

  const sizeSqmNum = Number.parseFloat(sizeSqm) || undefined
  const buildingYearNum = Number.parseInt(buildingYear, 10) || undefined
  const isValidPostcode = /^\d{5}$/.test(postcode)

  const { data: estimate, isFetching } = useRentEstimate(
    postcode,
    sizeSqmNum,
    buildingYearNum,
  )

  const stateName = estimate?.stateCode
    ? (STATE_NAME_BY_CODE[estimate.stateCode] ?? estimate.stateCode)
    : null

  const hasResult =
    estimate?.estimatedRentPerSqm != null && estimate.estimatedRentPerSqm > 0
  // Triggered by the user's inputs (props), not by the query data.
  useTrackOnFirstChange(
    `${postcode}|${sizeSqm}|${buildingYear}`,
    hasResult,
    ANALYTICS_EVENTS.calculatorUsed,
    { calculator: ANALYTICS_CALCULATORS.rentAnalyser },
  )

  return (
    <div className="space-y-6">
      <div className="space-y-4">
        <FormRow
          htmlFor="re-postcode"
          label={t("rentAnalyser.postcode")}
          required
        >
          <Input
            id="re-postcode"
            type="text"
            inputMode="numeric"
            placeholder={t("rentAnalyser.market.postcodePlaceholder")}
            maxLength={5}
            value={postcode}
            onChange={(e) =>
              onPostcodeChange(e.target.value.replace(/\D/g, "").slice(0, 5))
            }
          />
          {postcode.length > 0 && !isValidPostcode && (
            <p className="mt-1 text-xs text-destructive">
              {t("rentAnalyser.market.postcodeError")}
            </p>
          )}
        </FormRow>

        <FormRow
          htmlFor="re-size"
          label={t("rentAnalyser.market.size")}
          optional
          tooltip={t("rentAnalyser.market.sizeTooltip")}
        >
          <Input
            id="re-size"
            type="text"
            inputMode="numeric"
            placeholder={t("rentAnalyser.sizePlaceholder")}
            value={sizeSqm}
            onChange={(e) =>
              onSizeSqmChange(e.target.value.replace(/[^\d.]/g, ""))
            }
          />
        </FormRow>

        <FormRow
          htmlFor="re-year"
          label={t("rentAnalyser.buildingYear")}
          optional
          tooltip={t("rentAnalyser.market.buildingYearTooltip")}
        >
          <Input
            id="re-year"
            type="text"
            inputMode="numeric"
            placeholder={t("rentAnalyser.market.buildingYearPlaceholder")}
            maxLength={4}
            value={buildingYear}
            onChange={(e) =>
              onBuildingYearChange(
                e.target.value.replace(/\D/g, "").slice(0, 4),
              )
            }
          />
        </FormRow>
      </div>

      <div
        // The key number strip brings its own hairline
        className={cn(
          "space-y-6",
          !(isValidPostcode && hasResult && !isFetching) && "border-t pt-6",
        )}
        aria-live="polite"
        data-testid="market-rent-result"
      >
        {isFetching && (
          <CalculatorEmptyState>
            {t("rentAnalyser.market.loading")}
          </CalculatorEmptyState>
        )}
        {!isFetching && !isValidPostcode && (
          <CalculatorEmptyState>
            {t("rentAnalyser.market.empty")}
          </CalculatorEmptyState>
        )}
        {!isFetching && isValidPostcode && !hasResult && (
          <CalculatorEmptyState>
            {t("rentAnalyser.market.noData", { postcode })}
          </CalculatorEmptyState>
        )}
        {!isFetching && isValidPostcode && hasResult && (
          <>
            <KeyNumberStrip
              data-testid="market-rent-key-numbers"
              numbers={[
                {
                  label: t("rentAnalyser.market.rentPerSqm"),
                  value: CURRENCY_PER_SQM.format(
                    estimate.estimatedRentPerSqm ?? 0,
                  ),
                  note: t("rentAnalyser.market.rentPerSqmNote"),
                },
                {
                  label: t("rentAnalyser.market.perMonth"),
                  value:
                    estimate.monthlyRent != null && sizeSqmNum
                      ? CURRENCY_0.format(estimate.monthlyRent)
                      : "–",
                  note: sizeSqmNum
                    ? t("rentAnalyser.market.coldRentFor", { size: sizeSqmNum })
                    : t("rentAnalyser.market.enterSize"),
                },
                ...(estimate.rentRange
                  ? [
                      {
                        label: t("rentAnalyser.market.usualRange"),
                        value: `${CURRENCY_PER_SQM.format(estimate.rentRange.min)}–${CURRENCY_PER_SQM.format(estimate.rentRange.max)}`,
                        note: t("rentAnalyser.market.perSqm"),
                      },
                    ]
                  : []),
              ]}
            />
            <ResultRows
              rows={[
                ...(estimate.city
                  ? [
                      {
                        label: t("rentAnalyser.market.city"),
                        value: estimate.city,
                      },
                    ]
                  : []),
                ...(stateName
                  ? [
                      {
                        label: t("rentAnalyser.market.state"),
                        value: stateName,
                      },
                    ]
                  : []),
                ...(estimate.source
                  ? [
                      {
                        label: t("rentAnalyser.market.source"),
                        value: (
                          <span className="inline-flex items-center gap-2">
                            {estimate.source}
                            <Badge variant="outline">
                              {t(
                                `rentAnalyser.market.certainty.${estimate.confidence}`,
                              )}
                            </Badge>
                          </span>
                        ),
                      },
                    ]
                  : []),
              ]}
            />
            <p className="text-sm">
              {t("rentAnalyser.market.evaluationHint")}{" "}
              <Link
                to="/calculators"
                search={{ tab: "property-evaluation" }}
                className="inline-flex items-center gap-1 font-medium underline underline-offset-4 hover:text-primary"
              >
                {t("rentAnalyser.market.evaluationLink")}
                <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
              </Link>
            </p>
          </>
        )}

        <CalculatorNote>
          <p className="text-xs leading-relaxed">
            {estimate?.dataFreshness
              ? t("rentAnalyser.market.freshness", {
                  date: formatDay(estimate.dataFreshness.lastUpdated),
                  count: estimate.dataFreshness.ageDays,
                })
              : t("rentAnalyser.market.noFreshness")}{" "}
            {t("rentAnalyser.market.disclaimer")}
          </p>
        </CalculatorNote>
      </div>
    </div>
  )
}

// ***************************************************************************
//                              Export
// ***************************************************************************

export { MarketRentSection }
