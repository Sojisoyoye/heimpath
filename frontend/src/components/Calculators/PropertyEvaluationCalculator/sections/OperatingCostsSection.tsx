/**
 * Operating Costs Section
 * Inputs for allocable and non-allocable property management costs
 */

import { useTranslation } from "react-i18next"
import {
  EUR_FORMATTER_2 as CURRENCY_FORMATTER,
  PERCENT_FORMATTER,
} from "@/common/utils/formatters"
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
  const { t } = useTranslation("evaluate")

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
      title={t("form.costs.title")}
      description={t("form.costs.description")}
      className={className}
    >
      {/* Allocable and Non-Allocable Costs inputs */}
      <div className="space-y-3">
        <FormRow
          htmlFor="hausgeldAllocable"
          label={t("form.costs.hausgeldAllocable")}
          tooltip={t("form.costs.hausgeldAllocableTooltip")}
        >
          <Input
            id="hausgeldAllocable"
            type="number"
            step="10"
            min="0"
            placeholder={t("form.costs.hausgeldAllocablePlaceholder")}
            value={values.hausgeldAllocable || ""}
            onChange={(e) =>
              handleNumberChange("hausgeldAllocable", e.target.value)
            }
          />
        </FormRow>
        <FormRow
          htmlFor="propertyTaxMonthly"
          label={t("form.costs.propertyTax")}
          tooltip={t("form.costs.propertyTaxTooltip")}
        >
          <Input
            id="propertyTaxMonthly"
            type="number"
            step="1"
            min="0"
            placeholder={t("form.costs.propertyTaxPlaceholder")}
            value={values.propertyTaxMonthly || ""}
            onChange={(e) =>
              handleNumberChange("propertyTaxMonthly", e.target.value)
            }
          />
        </FormRow>

        <SummaryRows
          rows={[
            {
              label: t("form.costs.tenantPays"),
              value: CURRENCY_FORMATTER.format(totalAllocable),
            },
          ]}
        />

        <FormRow
          htmlFor="hausgeldNonAllocable"
          label={t("form.costs.hausgeldNonAllocable")}
          tooltip={t("form.costs.hausgeldNonAllocableTooltip")}
        >
          <Input
            id="hausgeldNonAllocable"
            type="number"
            step="10"
            min="0"
            placeholder={t("form.costs.hausgeldNonAllocablePlaceholder")}
            value={values.hausgeldNonAllocable || ""}
            onChange={(e) =>
              handleNumberChange("hausgeldNonAllocable", e.target.value)
            }
          />
        </FormRow>
        <FormRow
          htmlFor="reservesPortion"
          label={t("form.costs.reserves")}
          tooltip={t("form.costs.reservesTooltip")}
        >
          <Input
            id="reservesPortion"
            type="number"
            step="1"
            min="0"
            placeholder={t("form.costs.reservesPlaceholder")}
            value={values.reservesPortion || ""}
            onChange={(e) =>
              handleNumberChange("reservesPortion", e.target.value)
            }
          />
        </FormRow>

        <SummaryRows
          rows={[
            {
              label: t("form.costs.youPay"),
              value: CURRENCY_FORMATTER.format(totalNonAllocable),
            },
            {
              label: t("form.costs.shareOfRent"),
              value: PERCENT_FORMATTER.format(nonAllocablePercentOfRent / 100),
            },
            {
              label: t("form.costs.hausgeldTotal"),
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
