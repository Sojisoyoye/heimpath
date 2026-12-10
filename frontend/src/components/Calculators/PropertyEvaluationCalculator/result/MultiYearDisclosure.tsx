/**
 * Multi-Year Disclosure
 * "Over 11 years" behind a + toggle: the multi-year KPIs, the chart and the
 * year-by-year table, then the depreciation detail. Pass only (task #312).
 */

import { useTranslation } from "react-i18next"

import { cn, formatMoney } from "@/common/utils"
import { formatRate } from "@/common/utils/formatters"
import { AfaCard, AnnualCashflowTable } from "../sections"
import type { EvaluationResults, PropertyEvaluationState } from "../types"

interface IProps {
  results: EvaluationResults
  inputs: PropertyEvaluationState
}

interface IFigure {
  label: string
  value: number
  note?: string
}

/******************************************************************************
                              Components
******************************************************************************/

/** One multi-year figure. */
function Figure(props: IFigure) {
  const { label, value, note } = props
  return (
    <div>
      <p className="text-[13px] text-ink-3">{label}</p>
      <p
        className={cn(
          "tabular-nums mt-1 text-xl font-medium tracking-[-0.01em]",
          Math.round(value) < 0 && "text-destructive",
        )}
      >
        {formatMoney(value)}
      </p>
      {note && <p className="text-[13px] text-ink-3">{note}</p>}
    </div>
  )
}

/** Default component. The multi-year model, collapsed by default. */
function MultiYearDisclosure(props: IProps) {
  const { results, inputs } = props
  const { t } = useTranslation("evaluate")
  const years = results.annualRows.length
  const { rent } = inputs

  return (
    <details
      className="group mt-12 border-y sm:mt-14"
      data-testid="multi-year-disclosure"
    >
      <summary className="flex cursor-pointer list-none items-center justify-between py-[18px] text-[17px] font-semibold [&::-webkit-details-marker]:hidden">
        {t("result.multiYear.summary", { years })}
        <span aria-hidden="true" className="text-[22px] font-normal text-ink-3">
          <span className="group-open:hidden">+</span>
          <span className="hidden group-open:inline">{"−"}</span>
        </span>
      </summary>
      <div className="space-y-6 pb-6" data-testid="multi-year-body">
        <div className="grid gap-4 sm:grid-cols-3">
          <Figure
            label={t("result.multiYear.putIn")}
            value={results.totalEquityInvested}
          />
          <Figure
            label={t("result.multiYear.cashflowYears", { years })}
            value={results.totalOperatingCfAfterTax}
            note={t("result.multiYear.withoutSelling")}
          />
          <Figure
            label={t("result.multiYear.leftAfterSale", { years })}
            value={results.exitNetSaleProceeds}
            note={t("result.multiYear.leftAfterSaleNote")}
          />
        </div>
        <dl className="tabular-nums border-t text-sm">
          <div className="flex justify-between gap-4 border-b py-2">
            <dt className="text-muted-foreground">
              {t("result.multiYear.totalWithSale")}
            </dt>
            <dd>{formatMoney(results.totalNetCfAfterTax)}</dd>
          </div>
          <div className="flex justify-between gap-4 border-b py-2">
            <dt className="text-muted-foreground">
              {t("result.multiYear.equityGain")}
            </dt>
            <dd
              className={cn(
                Math.round(results.finalEquityKpi) < 0 && "text-destructive",
              )}
            >
              {formatMoney(results.finalEquityKpi)}
            </dd>
          </div>
        </dl>

        <AnnualCashflowTable rows={results.annualRows} />

        <p className="text-[13px] text-ink-3">
          {t("result.multiYear.assumptions", {
            rentRise: formatRate(rent.rentIncreasePercent),
            valueRise: formatRate(rent.valueIncreasePercent),
            taxRate: formatRate(
              Math.round(results.personalMarginalTaxRate * 100),
            ),
            years,
          })}
        </p>

        <AfaCard
          purchasePrice={inputs.propertyInfo.purchasePrice}
          buildingSharePercent={rent.buildingSharePercent}
          depreciationRatePercent={rent.depreciationRatePercent}
          marginalTaxRatePercent={rent.marginalTaxRatePercent}
          annualRows={results.annualRows}
        />
      </div>
    </details>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { MultiYearDisclosure }
