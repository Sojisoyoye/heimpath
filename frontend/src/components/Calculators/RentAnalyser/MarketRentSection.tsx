/**
 * Market Rent Section — Section 1 of Rent Analyser
 * Live rent estimate based on Mietspiegel data for any German postcode.
 */

import { Link } from "@tanstack/react-router"
import { ArrowRight } from "lucide-react"
import { GERMAN_STATES } from "@/common/constants"
import {
  ANALYTICS_CALCULATORS,
  ANALYTICS_EVENTS,
} from "@/common/constants/analyticsEvents"
import { cn } from "@/common/utils"
import { EUR_FORMATTER_0, EUR_FORMATTER_2 } from "@/common/utils/formatters"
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

const CONFIDENCE_LABELS = {
  high: "High confidence",
  medium: "Medium confidence",
  low: "Low confidence",
} as const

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
        <FormRow htmlFor="re-postcode" label="Postcode" required>
          <Input
            id="re-postcode"
            type="text"
            inputMode="numeric"
            placeholder="e.g. 80331"
            maxLength={5}
            value={postcode}
            onChange={(e) =>
              onPostcodeChange(e.target.value.replace(/\D/g, "").slice(0, 5))
            }
          />
          {postcode.length > 0 && !isValidPostcode && (
            <p className="mt-1 text-xs text-destructive">
              Must be exactly 5 digits
            </p>
          )}
        </FormRow>

        <FormRow
          htmlFor="re-size"
          label="Size (m²)"
          optional
          tooltip="Property size used to calculate total monthly rent"
        >
          <Input
            id="re-size"
            type="text"
            inputMode="numeric"
            placeholder="e.g. 65"
            value={sizeSqm}
            onChange={(e) =>
              onSizeSqmChange(e.target.value.replace(/[^\d.]/g, ""))
            }
          />
        </FormRow>

        <FormRow
          htmlFor="re-year"
          label="Building year"
          optional
          tooltip="Construction year affects rent estimate via building-age adjustment"
        >
          <Input
            id="re-year"
            type="text"
            inputMode="numeric"
            placeholder="e.g. 1985"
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
          <CalculatorEmptyState>Looking up rents…</CalculatorEmptyState>
        )}
        {!isFetching && !isValidPostcode && (
          <CalculatorEmptyState>
            Enter a 5-digit postcode to see the usual rent.
          </CalculatorEmptyState>
        )}
        {!isFetching && isValidPostcode && !hasResult && (
          <CalculatorEmptyState>
            No rent data found for postcode {postcode}.
          </CalculatorEmptyState>
        )}
        {!isFetching && isValidPostcode && hasResult && (
          <>
            <KeyNumberStrip
              data-testid="market-rent-key-numbers"
              numbers={[
                {
                  label: "Rent per m²",
                  value: CURRENCY_PER_SQM.format(
                    estimate.estimatedRentPerSqm ?? 0,
                  ),
                  note: "Mietspiegel, 2024 estimate",
                },
                {
                  label: "Per month",
                  value:
                    estimate.monthlyRent != null && sizeSqmNum
                      ? CURRENCY_0.format(estimate.monthlyRent)
                      : "–",
                  note: sizeSqmNum
                    ? `Cold rent for ${sizeSqmNum} m²`
                    : "Enter the size",
                },
                ...(estimate.rentRange
                  ? [
                      {
                        label: "Usual range",
                        value: `${CURRENCY_PER_SQM.format(estimate.rentRange.min)}–${CURRENCY_PER_SQM.format(estimate.rentRange.max)}`,
                        note: "Per m²",
                      },
                    ]
                  : []),
              ]}
            />
            <ResultRows
              rows={[
                ...(estimate.city
                  ? [{ label: "City", value: estimate.city }]
                  : []),
                ...(stateName ? [{ label: "State", value: stateName }] : []),
                ...(estimate.source
                  ? [
                      {
                        label: "Source",
                        value: (
                          <span className="inline-flex items-center gap-2">
                            {estimate.source}
                            <Badge variant="outline">
                              {CONFIDENCE_LABELS[estimate.confidence]}
                            </Badge>
                          </span>
                        ),
                      },
                    ]
                  : []),
              ]}
            />
            <p className="text-sm">
              Use this rent to see what a flat earns you.{" "}
              <Link
                to="/calculators"
                search={{ tab: "property-evaluation" }}
                className="inline-flex items-center gap-1 font-medium underline underline-offset-4 hover:text-primary"
              >
                Open the property evaluation
                <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
              </Link>
            </p>
          </>
        )}

        <CalculatorNote>
          <p className="text-xs leading-relaxed">
            {estimate?.dataFreshness
              ? `Estimates are based on Mietspiegel data last updated on ${estimate.dataFreshness.lastUpdated} (${estimate.dataFreshness.ageDays} days ago).`
              : "Estimates are based on Mietspiegel averages and state-level data."}{" "}
            Actual rents vary by neighbourhood, furnishing, and condition. For
            investment decisions, always cross-check with current listings on
            Immoscout24 or similar portals.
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
