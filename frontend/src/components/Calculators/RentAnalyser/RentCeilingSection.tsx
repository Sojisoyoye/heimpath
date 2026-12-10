/**
 * Rent Ceiling Section — Section 2 of Rent Analyser
 * Checks whether a rent exceeds the legal Mietpreisbremse cap (§556d BGB).
 * Postcode, size, and building year are shared from Section 1.
 */

import { useState } from "react"
import {
  ANALYTICS_CALCULATORS,
  ANALYTICS_EVENTS,
} from "@/common/constants/analyticsEvents"
import { cn } from "@/common/utils"
import { EUR_FORMATTER_0 } from "@/common/utils/formatters"
import { AssumptionsNote } from "@/components/Common/AssumptionsNote"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { useCheckRentCeiling } from "@/hooks/mutations/useCalculatorMutations"
import useCustomToast from "@/hooks/useCustomToast"
import { track } from "@/lib/analytics"
import type { RentCeilingCity, RentCeilingStatus } from "@/models/calculator"
import {
  CalculatorEmptyState,
  CalculatorSubheading,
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

const EUR = EUR_FORMATTER_0

const CITIES: { value: RentCeilingCity; label: string }[] = [
  { value: "berlin", label: "Berlin" },
  { value: "hamburg", label: "Hamburg" },
  { value: "munich", label: "Munich" },
  { value: "frankfurt", label: "Frankfurt" },
]

const STATUS_LABELS: Record<RentCeilingStatus, string> = {
  OVER_LIMIT: "over the legal limit",
  AT_RISK: "close to the legal limit",
  WITHIN_LIMIT: "within the legal limit",
  ROOM_TO_INCREASE: "below the limit, with room to increase",
}

// ***************************************************************************
//                              Main Component
// ***************************************************************************

function RentCeilingSection(props: Readonly<IProps>) {
  const {
    postcode,
    onPostcodeChange,
    sizeSqm,
    onSizeSqmChange,
    buildingYear,
    onBuildingYearChange,
  } = props

  const [city, setCity] = useState<RentCeilingCity>("berlin")
  const [currentRent, setCurrentRent] = useState("")

  const check = useCheckRentCeiling()
  const { showErrorToast } = useCustomToast()

  const allFilled =
    postcode.length === 5 && sizeSqm.length > 0 && currentRent.length > 0

  function handleCheck() {
    check.mutate(
      {
        city,
        postcode,
        sizeSqm: Number(sizeSqm),
        currentRent: Number(currentRent),
        ...(buildingYear ? { buildingYear: Number(buildingYear) } : {}),
      },
      {
        onSuccess: () =>
          track(ANALYTICS_EVENTS.calculatorUsed, {
            calculator: ANALYTICS_CALCULATORS.rentCeiling,
          }),
        onError: () =>
          showErrorToast("Check failed — verify the postcode and city"),
      },
    )
  }

  const result = check.data

  return (
    <div className="space-y-6">
      <div className="space-y-4">
        <FormRow htmlFor="rc-city" label="City">
          <Select
            value={city}
            onValueChange={(v) => setCity(v as RentCeilingCity)}
          >
            <SelectTrigger id="rc-city" className="w-full">
              <SelectValue placeholder="Select city" />
            </SelectTrigger>
            <SelectContent>
              {CITIES.map((c) => (
                <SelectItem key={c.value} value={c.value}>
                  {c.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </FormRow>

        {/* Postcode, size and building year are shared with the market rent */}
        <FormRow label="Postcode" htmlFor="rc-postcode" required>
          <Input
            id="rc-postcode"
            type="text"
            inputMode="numeric"
            maxLength={5}
            placeholder="e.g. 10115"
            value={postcode}
            onChange={(e) =>
              onPostcodeChange(e.target.value.replace(/\D/g, "").slice(0, 5))
            }
          />
        </FormRow>

        <FormRow label="Flat size (m²)" htmlFor="rc-sizeSqm" required>
          <Input
            id="rc-sizeSqm"
            type="number"
            min="1"
            max="1000"
            placeholder="e.g. 65"
            value={sizeSqm}
            onChange={(e) => onSizeSqmChange(e.target.value)}
          />
        </FormRow>

        <FormRow
          label="Building year"
          htmlFor="rc-buildingYear"
          optional
          tooltip="Construction year — accepted for future Mietspiegel adjustments"
        >
          <Input
            id="rc-buildingYear"
            type="number"
            min="1800"
            max="2030"
            placeholder="e.g. 1990"
            value={buildingYear}
            onChange={(e) => onBuildingYearChange(e.target.value)}
          />
        </FormRow>

        <FormRow
          label="Monthly cold rent (€)"
          htmlFor="rc-currentRent"
          required
        >
          <Input
            id="rc-currentRent"
            type="number"
            min="1"
            placeholder="e.g. 1200"
            value={currentRent}
            onChange={(e) => setCurrentRent(e.target.value)}
          />
        </FormRow>

        <div className="pt-2">
          <Button
            size="lg"
            className="px-5"
            onClick={handleCheck}
            disabled={!allFilled || check.isPending}
          >
            {check.isPending ? "Checking…" : "Check the rent"}
          </Button>
        </div>
      </div>

      <div
        className="space-y-4 border-t pt-6"
        aria-live="polite"
        data-testid="rent-ceiling-result"
      >
        {!result ? (
          <CalculatorEmptyState>
            Fill in the rent and the flat to check it against the cap.
          </CalculatorEmptyState>
        ) : (
          <>
            <CalculatorSubheading
              className={cn(
                "text-lg",
                result.status === "OVER_LIMIT" && "text-destructive",
              )}
            >
              This rent is {STATUS_LABELS[result.status]}
            </CalculatorSubheading>

            {result.status === "OVER_LIMIT" && (
              <p className="text-sm">
                You may be liable for up to 2 years of overpaid rent — consider
                speaking to a Rechtsanwalt specialising in tenancy law
                (Mietrecht).
              </p>
            )}

            <ResultRows
              rows={[
                { label: "Your rent", value: EUR.format(result.currentRent) },
                {
                  label: "Legal ceiling",
                  value: EUR.format(result.ceilingRent),
                  strong: true,
                },
                {
                  label: "Reference rent (Mietspiegel)",
                  value: `${result.referenceRentPerSqm.toFixed(2)} €/m²`,
                },
                { label: "Flat size", value: `${result.sizeSqm} m²` },
                ...(result.status === "OVER_LIMIT"
                  ? [
                      {
                        label: "Overpayment",
                        hint: "Charged above the legal ceiling each month",
                        value: EUR.format(result.overpaymentEur),
                        strong: true,
                        tone: "loss" as const,
                      },
                    ]
                  : []),
                ...(result.status === "ROOM_TO_INCREASE"
                  ? [
                      {
                        label: "Could increase by",
                        hint: "Headroom before reaching the ceiling",
                        value: EUR.format(result.roomToIncreaseEur),
                        strong: true,
                      },
                    ]
                  : []),
              ]}
            />

            <AssumptionsNote>
              Source: {result.dataSource}. {result.disclaimer}
            </AssumptionsNote>
          </>
        )}
      </div>
    </div>
  )
}

// ***************************************************************************
//                              Export
// ***************************************************************************

export { RentCeilingSection }
