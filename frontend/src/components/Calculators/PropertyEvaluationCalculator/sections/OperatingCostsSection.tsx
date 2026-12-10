/**
 * Operating Costs Section
 * Inputs for allocable and non-allocable property management costs
 */

import { EUR_FORMATTER_2 as CURRENCY_FORMATTER } from "@/common/utils/formatters"
import { Input } from "@/components/ui/input"
import { FormRow } from "../../common/FormRow"
import type { OperatingCostsInputs } from "../types"
import { InputSection, SummaryRows } from "./InputSection"

interface IProps {
  values: OperatingCostsInputs
  coldRentMonthly: number
  onChange: (updates: Partial<OperatingCostsInputs>) => void
  className?: string
}

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Operating costs section. */
function OperatingCostsSection(props: IProps) {
  const { values, coldRentMonthly, onChange, className } = props

  const handleNumberChange = (
    field: keyof OperatingCostsInputs,
    value: string,
  ) => {
    const num = parseFloat(value) || 0
    onChange({ [field]: num })
  }

  const totalAllocable = values.hausgeldAllocable + values.propertyTaxMonthly
  const totalNonAllocable = values.hausgeldNonAllocable + values.reservesPortion
  const overallHausgeld = totalAllocable + totalNonAllocable
  const nonAllocablePercentOfRent =
    coldRentMonthly > 0 ? (totalNonAllocable / coldRentMonthly) * 100 : 0

  return (
    <InputSection
      title="Running costs"
      description="Hausgeld and property tax, from the Hausgeldabrechnung"
      className={className}
    >
      {/* Allocable and Non-Allocable Costs inputs */}
      <div className="space-y-3">
        <FormRow
          htmlFor="hausgeldAllocable"
          label="Hausgeld the tenant pays (€/month)"
          tooltip="Umlagefähige Nebenkosten (allocable ancillary costs) — costs passed through to the tenant (heating, water, garbage, cleaning, etc.)"
        >
          <Input
            id="hausgeldAllocable"
            type="number"
            step="10"
            min="0"
            placeholder="e.g., 116"
            value={values.hausgeldAllocable || ""}
            onChange={(e) =>
              handleNumberChange("hausgeldAllocable", e.target.value)
            }
          />
        </FormRow>
        <FormRow
          htmlFor="propertyTaxMonthly"
          label="Property tax (€/month)"
          tooltip="Grundsteuer — municipal property tax, allocable to the tenant under German law"
        >
          <Input
            id="propertyTaxMonthly"
            type="number"
            step="1"
            min="0"
            placeholder="e.g., 7"
            value={values.propertyTaxMonthly || ""}
            onChange={(e) =>
              handleNumberChange("propertyTaxMonthly", e.target.value)
            }
          />
        </FormRow>

        <SummaryRows
          rows={[
            {
              label: "Costs the tenant pays",
              value: CURRENCY_FORMATTER.format(totalAllocable),
            },
          ]}
        />

        <FormRow
          htmlFor="hausgeldNonAllocable"
          label="Hausgeld you pay (€/month)"
          tooltip="Nicht umlagefähige Kosten (non-allocable costs) — landlord-only costs that cannot be passed to the tenant (property management fees, etc.)"
        >
          <Input
            id="hausgeldNonAllocable"
            type="number"
            step="10"
            min="0"
            placeholder="e.g., 23"
            value={values.hausgeldNonAllocable || ""}
            onChange={(e) =>
              handleNumberChange("hausgeldNonAllocable", e.target.value)
            }
          />
        </FormRow>
        <FormRow
          htmlFor="reservesPortion"
          label="Repair fund (€/month)"
          tooltip="Instandhaltungsrücklage — mandatory repair fund contribution for the building, set by the HOA"
        >
          <Input
            id="reservesPortion"
            type="number"
            step="1"
            min="0"
            placeholder="e.g., 7"
            value={values.reservesPortion || ""}
            onChange={(e) =>
              handleNumberChange("reservesPortion", e.target.value)
            }
          />
        </FormRow>

        <SummaryRows
          rows={[
            {
              label: "Costs you pay",
              value: CURRENCY_FORMATTER.format(totalNonAllocable),
            },
            {
              label: "Share of the cold rent",
              value: `${nonAllocablePercentOfRent.toFixed(1)}%`,
            },
            {
              label: "Hausgeld in total",
              value: CURRENCY_FORMATTER.format(overallHausgeld),
              strong: true,
            },
          ]}
        />
      </div>
    </InputSection>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { OperatingCostsSection }
