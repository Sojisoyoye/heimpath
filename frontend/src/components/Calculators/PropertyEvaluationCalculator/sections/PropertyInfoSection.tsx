/**
 * Property Information Section
 * Inputs for address, size, price, and transaction fees
 */

import { ChevronDown } from "lucide-react"
import { useState } from "react"
import { useTranslation } from "react-i18next"
import { GERMAN_STATES } from "@/common/constants"
import { cn } from "@/common/utils"
import {
  EUR_FORMATTER_0 as CURRENCY_FORMATTER,
  formatNumber as formatLocaleNumber,
  formatNumber,
  formatRate,
} from "@/common/utils/formatters"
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
import { InputSection, SummaryRows } from "./InputSection"

interface IProps {
  values: PropertyInfoInputs
  onChange: (updates: Partial<PropertyInfoInputs>) => void
  /** Inline messages for the required fields, after a failed submit. */
  errors?: { squareMeters?: string; purchasePrice?: string }
  className?: string
}

/******************************************************************************
                              Functions
******************************************************************************/

/** Number with thousands separators in the site language; empty for 0. */
function formatInputNumber(value: number): string {
  if (value === 0) return ""
  return formatNumber(value)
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
  const { values, onChange, errors, className } = props
  const { t } = useTranslation("evaluate")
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
    <InputSection
      title={t("form.property.title")}
      description={t("form.property.description")}
      className={className}
    >
      <FormRow htmlFor="address" label={t("form.property.address")} optional>
        <Input
          id="address"
          type="text"
          placeholder={t("form.property.addressPlaceholder")}
          value={values.address}
          onChange={(e) => onChange({ address: e.target.value })}
        />
      </FormRow>
      <FormRow
        htmlFor="stateCode"
        label={t("form.property.state")}
        tooltip={t("form.property.stateTooltip")}
      >
        <Select
          value={values.stateCode ?? ""}
          onValueChange={handleStateChange}
        >
          <SelectTrigger id="stateCode" className="w-full">
            <SelectValue placeholder={t("form.property.statePlaceholder")} />
          </SelectTrigger>
          <SelectContent>
            {GERMAN_STATES.map((state) => (
              <SelectItem key={state.code} value={state.code}>
                {t("form.property.stateOption", {
                  name: state.name,
                  rate: formatRate(state.transferTaxRate),
                })}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </FormRow>
      <FormRow
        htmlFor="squareMeters"
        label={t("form.property.squareMeters")}
        tooltip={t("form.property.squareMetersTooltip")}
        required
        error={errors?.squareMeters}
      >
        <Input
          id="squareMeters"
          aria-invalid={errors?.squareMeters ? true : undefined}
          type="number"
          step="0.1"
          min="0"
          placeholder={t("form.property.squareMetersPlaceholder")}
          value={values.squareMeters || ""}
          onChange={(e) => handlePercentChange("squareMeters", e.target.value)}
        />
      </FormRow>
      <FormRow
        htmlFor="purchasePrice"
        label={t("form.property.purchasePrice")}
        required
        error={errors?.purchasePrice}
      >
        <Input
          id="purchasePrice"
          aria-invalid={errors?.purchasePrice ? true : undefined}
          type="text"
          inputMode="numeric"
          placeholder={t("form.property.purchasePricePlaceholder")}
          value={formatInputNumber(values.purchasePrice)}
          onChange={(e) => handleNumberChange("purchasePrice", e.target.value)}
        />
      </FormRow>

      {/* Price per sqm display */}
      {pricePerSqm > 0 && (
        <SummaryRows
          rows={[
            {
              label: t("form.property.pricePerSqm"),
              value: CURRENCY_FORMATTER.format(pricePerSqm),
            },
          ]}
        />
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
          {t("form.property.feesToggle")}
          <span className="block text-xs font-normal">
            {t("form.property.feesSummary", {
              broker: formatRate(values.brokerFeePercent),
              notary: formatRate(values.notaryFeePercent),
              landRegistry: formatRate(values.landRegistryFeePercent),
              transferTax: formatRate(values.transferTaxPercent),
            })}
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
          label={t("form.property.brokerFee")}
          tooltip={t("form.property.brokerFeeTooltip")}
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
          label={t("form.property.notaryFee")}
          tooltip={t("form.property.notaryFeeTooltip")}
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
          label={t("form.property.landRegistryFee")}
          tooltip={t("form.property.landRegistryFeeTooltip")}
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
          label={t("form.property.transferTax")}
          tooltip={t("form.property.transferTaxTooltip")}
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
        <SummaryRows
          rows={[
            {
              label: t("form.property.buyingCostsTotal", {
                percent: formatLocaleNumber(totalIncidentalPercent, 2),
              }),
              value: CURRENCY_FORMATTER.format(totalIncidentalCosts),
            },
          ]}
        />
      )}
    </InputSection>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { PropertyInfoSection }
