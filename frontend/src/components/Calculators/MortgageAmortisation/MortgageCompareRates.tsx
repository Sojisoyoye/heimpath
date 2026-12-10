/**
 * Mortgage Compare Rates
 * Side-by-side comparison of 2-3 rate scenarios
 */

import { Plus, X } from "lucide-react"
import { useState } from "react"
import { useTranslation } from "react-i18next"
import { EUR_FORMATTER_0 } from "@/common/utils/formatters"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import type {
  MortgageInput,
  MortgageResult,
  MortgageScenarioInput,
} from "@/models/mortgageAmortisation"
import { CalculatorSection, ResultRows } from "../common/CalculatorLayout"
import { calculateCompareScenarios } from "./mortgageCalculations"

interface IProps {
  baseInput: MortgageInput
}

/******************************************************************************
                              Constants
******************************************************************************/

const CURRENCY = EUR_FORMATTER_0

function genId(): string {
  return crypto.randomUUID()
}

const DEFAULT_SCENARIO: Omit<MortgageScenarioInput, "id"> = {
  label: "",
  interestRate: 3.5,
  initialRepaymentRate: 2,
  fixedRatePeriod: 10,
  specialRepaymentPercent: 0,
}

const MAX_SCENARIOS = 3

/******************************************************************************
                              Components
******************************************************************************/

function ScenarioRow(
  props: Readonly<{
    index: number
    scenario: MortgageScenarioInput
    onChange: (s: MortgageScenarioInput) => void
    onRemove: () => void
    canRemove: boolean
  }>,
) {
  const { index, scenario, onChange, onRemove, canRemove } = props
  const { t } = useTranslation("calculators")
  const number = index + 1

  const updateField = (key: keyof MortgageScenarioInput, v: string) =>
    onChange({
      ...scenario,
      [key]: key === "label" ? v : Number.parseFloat(v) || 0,
    })

  return (
    <div className="space-y-3 border-t pt-4">
      <div className="flex items-center gap-2">
        <input
          id={`label-${index}`}
          type="text"
          placeholder={t("mortgage.compare.scenario", { number })}
          value={scenario.label}
          onChange={(e) => updateField("label", e.target.value)}
          className="min-w-0 flex-1 border-b border-transparent bg-transparent text-sm font-medium transition-colors placeholder:text-muted-foreground focus:border-border focus:outline-none"
          aria-label={t("mortgage.compare.scenarioName", { number })}
        />
        {canRemove && (
          <Button
            variant="ghost"
            size="sm"
            onClick={onRemove}
            className="h-7 shrink-0 px-2 text-muted-foreground"
            aria-label={t("mortgage.compare.removeScenario", { number })}
          >
            <X aria-hidden="true" className="h-3.5 w-3.5" />
          </Button>
        )}
      </div>
      <div className="grid grid-cols-3 gap-3">
        <div className="space-y-1.5">
          <Label htmlFor={`rate-${index}`} className="text-xs">
            {t("mortgage.compare.interestRate")}
          </Label>
          <Input
            id={`rate-${index}`}
            type="number"
            min="0"
            max="15"
            step="0.1"
            value={scenario.interestRate}
            onChange={(e) => updateField("interestRate", e.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`repay-${index}`} className="text-xs">
            {t("mortgage.compare.repayment")}
          </Label>
          <Input
            id={`repay-${index}`}
            type="number"
            min="1"
            max="10"
            step="0.5"
            value={scenario.initialRepaymentRate}
            onChange={(e) =>
              updateField("initialRepaymentRate", e.target.value)
            }
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`fixed-${index}`} className="text-xs">
            {t("mortgage.compare.fixedYears")}
          </Label>
          <Input
            id={`fixed-${index}`}
            type="number"
            min="5"
            max="30"
            step="5"
            value={scenario.fixedRatePeriod}
            onChange={(e) => updateField("fixedRatePeriod", e.target.value)}
          />
        </div>
      </div>
    </div>
  )
}

/** One scenario's outcome as hairline rows. */
function ScenarioResult(
  props: Readonly<{
    label: string
    result: MortgageResult
    isLeastInterest: boolean
  }>,
) {
  const { label, result, isLeastInterest } = props
  const { t } = useTranslation("calculators")

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2 text-sm font-medium">
        {label}
        {isLeastInterest && (
          <Badge variant="outline">{t("mortgage.compare.leastInterest")}</Badge>
        )}
      </div>
      <ResultRows
        rows={[
          {
            label: t("mortgage.results.monthlyPayment"),
            value: CURRENCY.format(result.monthlyPayment),
          },
          {
            label: t("mortgage.results.totalInterest"),
            value: CURRENCY.format(result.totalInterestOverLife),
          },
          {
            label: t("mortgage.results.paidOff"),
            value: t("mortgage.compare.paidOffValue", {
              date: result.fullRepaymentDate,
              years: result.yearsToFullRepayment,
            }),
          },
        ]}
      />
    </div>
  )
}

function MortgageCompareRates(props: Readonly<IProps>) {
  const { baseInput } = props
  const { t } = useTranslation("calculators")
  const [isOpen, setIsOpen] = useState(false)
  const [scenarios, setScenarios] = useState<MortgageScenarioInput[]>(() => [
    {
      ...DEFAULT_SCENARIO,
      id: genId(),
      label: t("mortgage.compare.scenario", { number: "A" }),
      interestRate: 3,
    },
    {
      ...DEFAULT_SCENARIO,
      id: genId(),
      label: t("mortgage.compare.scenario", { number: "B" }),
      interestRate: 4,
    },
  ])
  const [results, setResults] = useState<MortgageResult[] | null>(null)

  const handleScenarioChange = (idx: number, s: MortgageScenarioInput) => {
    setScenarios((prev) => prev.map((p, i) => (i === idx ? s : p)))
    setResults(null)
  }

  const handleRemove = (idx: number) => {
    setScenarios((prev) => prev.filter((_, i) => i !== idx))
    setResults(null)
  }

  const handleAdd = () => {
    setScenarios((prev) => [
      ...prev,
      {
        ...DEFAULT_SCENARIO,
        id: genId(),
        label: t("mortgage.compare.scenario", {
          number: String.fromCodePoint(65 + prev.length),
        }),
      },
    ])
    setResults(null)
  }

  const handleCompare = () => {
    const res = calculateCompareScenarios(baseInput, scenarios)
    setResults(res)
  }

  const winnerIdx = results
    ? results.reduce(
        (best, r, i) =>
          r.totalInterestOverLife < results[best].totalInterestOverLife
            ? i
            : best,
        0,
      )
    : -1

  return (
    <CalculatorSection
      title={t("mortgage.compare.title")}
      description={t("mortgage.compare.description")}
    >
      {!isOpen ? (
        <Button variant="outline" onClick={() => setIsOpen(true)}>
          {t("mortgage.compare.button")}
        </Button>
      ) : (
        <>
          <div className="space-y-4">
            {scenarios.map((s, i) => (
              <ScenarioRow
                key={s.id}
                index={i}
                scenario={s}
                onChange={(upd) => handleScenarioChange(i, upd)}
                onRemove={() => handleRemove(i)}
                canRemove={scenarios.length > 2}
              />
            ))}
          </div>

          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={handleCompare}>
              {t("mortgage.compare.button")}
            </Button>
            {scenarios.length < MAX_SCENARIOS && (
              <Button
                variant="ghost"
                onClick={handleAdd}
                className="gap-1.5 text-muted-foreground"
              >
                <Plus aria-hidden="true" className="h-4 w-4" />
                {t("mortgage.compare.addScenario")}
              </Button>
            )}
          </div>

          {results && (
            <div className="space-y-6 pt-2" aria-live="polite">
              {results.map((r, i) => (
                <ScenarioResult
                  key={scenarios[i].id}
                  label={
                    scenarios[i].label ||
                    t("mortgage.compare.scenario", { number: i + 1 })
                  }
                  result={r}
                  isLeastInterest={i === winnerIdx}
                />
              ))}
            </div>
          )}
        </>
      )}
    </CalculatorSection>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { MortgageCompareRates }
