/**
 * Shared Evaluation Inputs
 * Read-only summary of a shared property evaluation's inputs.
 */

import { formatEur } from "@/common/utils"
import {
  EUR_FORMATTER_2 as CURRENCY_FORMATTER,
  PERCENT_FORMATTER,
} from "@/common/utils/formatters"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import type { PropertyEvaluationRecord } from "@/models/propertyEvaluation"
import { EvaluationInputCard } from "./EvaluationInputCard"

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Read-only summary of the evaluation inputs. */
function SharedEvaluationInputs(props: {
  evaluation: PropertyEvaluationRecord
}) {
  const { evaluation } = props
  const { propertyInfo, rent, operatingCosts, financing } = evaluation.inputs

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {/* Property Info */}
      <Card>
        <CardHeader className="py-3">
          <CardTitle className="text-sm">Property Info</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-2 gap-2 pt-0">
          {propertyInfo.address && (
            <div className="col-span-2 rounded-md border p-2">
              <p className="text-xs text-muted-foreground">Address</p>
              <p className="font-medium text-sm">{propertyInfo.address}</p>
            </div>
          )}
          <EvaluationInputCard
            label="Size"
            value={`${propertyInfo.squareMeters} m²`}
          />
          <EvaluationInputCard
            label="Purchase Price"
            value={formatEur(propertyInfo.purchasePrice)}
          />
          <EvaluationInputCard
            label="Broker Fee"
            value={`${propertyInfo.brokerFeePercent}%`}
          />
          <EvaluationInputCard
            label="Transfer Tax"
            value={`${propertyInfo.transferTaxPercent}%`}
          />
        </CardContent>
      </Card>

      {/* Rent Parameters */}
      <Card>
        <CardHeader className="py-3">
          <CardTitle className="text-sm">Rent Parameters</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-2 gap-2 pt-0">
          <EvaluationInputCard
            label="Rent / m²"
            value={CURRENCY_FORMATTER.format(rent.rentPerSqm)}
          />
          <EvaluationInputCard
            label="Parking Rent"
            value={CURRENCY_FORMATTER.format(rent.parkingRent)}
          />
          <EvaluationInputCard
            label="Tax Rate"
            value={PERCENT_FORMATTER.format(rent.marginalTaxRatePercent / 100)}
          />
          <EvaluationInputCard
            label="Analysis Period"
            value={`${rent.analysisYears} years`}
          />
        </CardContent>
      </Card>

      {/* Operating Costs */}
      <Card>
        <CardHeader className="py-3">
          <CardTitle className="text-sm">Operating Costs</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-2 gap-2 pt-0">
          <EvaluationInputCard
            label="Hausgeld (allocable)"
            value={CURRENCY_FORMATTER.format(operatingCosts.hausgeldAllocable)}
          />
          <EvaluationInputCard
            label="Property Tax"
            value={CURRENCY_FORMATTER.format(operatingCosts.propertyTaxMonthly)}
          />
          <EvaluationInputCard
            label="Hausgeld (non-alloc.)"
            value={CURRENCY_FORMATTER.format(
              operatingCosts.hausgeldNonAllocable,
            )}
          />
          <EvaluationInputCard
            label="Reserves"
            value={CURRENCY_FORMATTER.format(operatingCosts.reservesPortion)}
          />
        </CardContent>
      </Card>

      {/* Financing */}
      <Card>
        <CardHeader className="py-3">
          <CardTitle className="text-sm">Financing</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-2 gap-2 pt-0">
          <EvaluationInputCard
            label="Loan"
            value={`${financing.loanPercent}%`}
          />
          <EvaluationInputCard
            label="Interest Rate"
            value={`${financing.interestRatePercent}%`}
          />
          <EvaluationInputCard
            label="Repayment Rate"
            value={`${financing.repaymentRatePercent}%`}
          />
          <EvaluationInputCard
            label="Incl. Closing Costs"
            value={financing.includeAcquisitionCosts ? "Yes" : "No"}
          />
        </CardContent>
      </Card>
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { SharedEvaluationInputs }
