/**
 * Property Information Section
 * Inputs for address, size, price, and transaction fees
 */

import { ChevronDown, Home } from "lucide-react"
import { useState } from "react"
import { GERMAN_STATES } from "@/common/constants"
import { SECTION_COLORS } from "@/common/constants/propertyEvaluation"
import { cn } from "@/common/utils"
import { EUR_FORMATTER_0 as CURRENCY_FORMATTER } from "@/common/utils/formatters"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { FormRow } from "../../common/FormRow"
import type { PropertyInfoInputs } from "../types"

interface IProps {
  values: PropertyInfoInputs
  onChange: (updates: Partial<PropertyInfoInputs>) => void
  className?: string
}

/******************************************************************************
                              Functions
******************************************************************************/

/** Format number with thousand separators. */
function formatNumber(value: number): string {
  if (value === 0) return ""
  return value.toLocaleString("de-DE")
}

/** Parse number from formatted string. */
function parseNumber(value: string): number {
  const cleaned = value.replace(/[^\d]/g, "")
  return cleaned ? parseInt(cleaned, 10) : 0
}

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Property information section. */
function PropertyInfoSection(props: IProps) {
  const { values, onChange, className } = props
  const [showFees, setShowFees] = useState(false)

  const handleNumberChange = (
    field: keyof PropertyInfoInputs,
    value: string,
  ) => {
    onChange({ [field]: parseNumber(value) })
  }

  const handlePercentChange = (
    field: keyof PropertyInfoInputs,
    value: string,
  ) => {
    const num = parseFloat(value) || 0
    onChange({ [field]: num })
  }

  const handleStateChange = (code: string) => {
    const state = GERMAN_STATES.find((s) => s.code === code)
    onChange({
      stateCode: code,
      ...(state ? { transferTaxPercent: state.transferTaxRate } : {}),
    })
  }

  const pricePerSqm =
    values.squareMeters > 0 ? values.purchasePrice / values.squareMeters : 0

  const totalIncidentalPercent =
    values.brokerFeePercent +
    values.notaryFeePercent +
    values.landRegistryFeePercent +
    values.transferTaxPercent

  const totalIncidentalCosts =
    values.purchasePrice * (totalIncidentalPercent / 100)

  return (
    <Card className={cn("overflow-hidden", className)}>
      <CardHeader className={cn("py-3", SECTION_COLORS.propertyInfo)}>
        <CardTitle className="flex items-center gap-2 text-base">
          <Home className="h-4 w-4" />
          Property Information
        </CardTitle>
        <p className="text-xs font-normal opacity-80 mt-1">
          Usually listed in the exposé
        </p>
      </CardHeader>
      <CardContent className="space-y-3 pt-4">
        <FormRow htmlFor="address" label="Address" optional>
          <Input
            id="address"
            type="text"
            placeholder="Enter property address"
            value={values.address}
            onChange={(e) => onChange({ address: e.target.value })}
          />
        </FormRow>
        <FormRow
          htmlFor="stateCode"
          label="State (Bundesland)"
          tooltip="Sets the property transfer tax (Grunderwerbsteuer) and compares price and rent with the state average"
        >
          <Select
            value={values.stateCode ?? ""}
            onValueChange={handleStateChange}
          >
            <SelectTrigger id="stateCode" className="w-full">
              <SelectValue placeholder="Select state" />
            </SelectTrigger>
            <SelectContent>
              {GERMAN_STATES.map((state) => (
                <SelectItem key={state.code} value={state.code}>
                  {state.name} ({state.transferTaxRate}% transfer tax)
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </FormRow>
        <FormRow
          htmlFor="squareMeters"
          label="Living Space (m²)"
          tooltip="Total usable living area in square meters, as listed in the property exposé (Wohnfläche)"
          required
        >
          <Input
            id="squareMeters"
            type="number"
            step="0.1"
            min="0"
            placeholder="e.g., 25.7"
            value={values.squareMeters || ""}
            onChange={(e) =>
              handlePercentChange("squareMeters", e.target.value)
            }
          />
        </FormRow>
        <FormRow htmlFor="purchasePrice" label="Purchase Price (EUR)">
          <Input
            id="purchasePrice"
            type="text"
            inputMode="numeric"
            placeholder="e.g., 240,000"
            value={formatNumber(values.purchasePrice)}
            onChange={(e) =>
              handleNumberChange("purchasePrice", e.target.value)
            }
          />
        </FormRow>

        {/* Price per sqm display */}
        {pricePerSqm > 0 && (
          <div className="rounded-md bg-muted/50 p-3">
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Price per m²</span>
              <span className="font-medium">
                {CURRENCY_FORMATTER.format(pricePerSqm)}
              </span>
            </div>
          </div>
        )}

        {/* Transaction Fees — collapsed; the total is shown below */}
        <button
          type="button"
          className="flex w-full items-center justify-between border-t pt-4 text-left text-sm font-medium text-muted-foreground hover:text-foreground"
          onClick={() => setShowFees((v) => !v)}
          aria-expanded={showFees}
          aria-controls="transaction-fees"
        >
          <span>
            Purchase costs (Kaufnebenkosten)
            <span className="block text-xs font-normal">
              Broker {values.brokerFeePercent}% · notary{" "}
              {values.notaryFeePercent}% · land registry{" "}
              {values.landRegistryFeePercent}% · transfer tax{" "}
              {values.transferTaxPercent}%
            </span>
          </span>
          <ChevronDown
            className={cn(
              "h-4 w-4 shrink-0 transition-transform",
              showFees && "rotate-180",
            )}
          />
        </button>
        <div id="transaction-fees" hidden={!showFees} className="space-y-3">
          <FormRow
            htmlFor="brokerFee"
            label="Broker Fee (%)"
            tooltip="Maklergebühr — agent commission, typically 3-7% split between buyer and seller"
          >
            <Input
              id="brokerFee"
              type="number"
              step="0.01"
              min="0"
              max="10"
              value={values.brokerFeePercent || ""}
              onChange={(e) =>
                handlePercentChange("brokerFeePercent", e.target.value)
              }
            />
          </FormRow>
          <FormRow
            htmlFor="notaryFee"
            label="Notary Fee (%)"
            tooltip="Notargebühren — legally required for property transfer, typically ~1.5% of purchase price"
          >
            <Input
              id="notaryFee"
              type="number"
              step="0.01"
              min="0"
              max="5"
              value={values.notaryFeePercent || ""}
              onChange={(e) =>
                handlePercentChange("notaryFeePercent", e.target.value)
              }
            />
          </FormRow>
          <FormRow
            htmlFor="landRegistryFee"
            label="Land Registry Fee (%)"
            tooltip="Grundbuchgebühren — fee for registering ownership in the Grundbuch, typically ~0.5%"
          >
            <Input
              id="landRegistryFee"
              type="number"
              step="0.01"
              min="0"
              max="2"
              value={values.landRegistryFeePercent || ""}
              onChange={(e) =>
                handlePercentChange("landRegistryFeePercent", e.target.value)
              }
            />
          </FormRow>
          <FormRow
            htmlFor="transferTax"
            label="Transfer Tax (%)"
            tooltip="Grunderwerbsteuer — varies by state (Bundesland), from 3.5% to 6.5% of purchase price"
          >
            <Input
              id="transferTax"
              type="number"
              step="0.1"
              min="0"
              max="10"
              value={values.transferTaxPercent || ""}
              onChange={(e) =>
                handlePercentChange("transferTaxPercent", e.target.value)
              }
            />
          </FormRow>
        </div>

        {/* Total incidental costs display */}
        {values.purchasePrice > 0 && (
          <div className="rounded-md bg-yellow-50 p-3 dark:bg-yellow-950/30">
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">
                Total Incidental Costs ({totalIncidentalPercent.toFixed(2)}%)
              </span>
              <span className="font-medium">
                {CURRENCY_FORMATTER.format(totalIncidentalCosts)}
              </span>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { PropertyInfoSection }
