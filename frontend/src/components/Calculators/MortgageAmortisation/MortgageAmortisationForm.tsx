/**
 * Mortgage Amortisation Form
 * Input form for German annuity mortgage calculation
 */

import { ChevronDown } from "lucide-react"
import { useState } from "react"
import { cn } from "@/common/utils"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import type { MortgageInput } from "@/models/mortgageAmortisation"
import { CalculatorSection } from "../common/CalculatorLayout"
import { FormRow } from "../common/FormRow"
import { syncDownPayment } from "./mortgageCalculations"

interface MortgageInitialValues {
  propertyPrice?: number
  downPaymentPercent?: number
  interestRate?: number
  initialRepaymentRate?: number
  fixedRatePeriod?: number
}

interface IProps {
  onCalculate: (inputs: MortgageInput) => void
  initialValues?: MortgageInitialValues
}

/******************************************************************************
                              Constants
******************************************************************************/

const INITIAL_STATE = {
  propertyPrice: "",
  downPaymentAmount: "",
  downPaymentPercent: "20",
  downPaymentMode: "percent" as "amount" | "percent",
  interestRate: "3.5",
  initialRepaymentRate: "2",
  fixedRatePeriod: "10",
  specialRepaymentPercent: "0",
}

const FIXED_RATE_OPTIONS = ["5", "10", "15", "20"]

/******************************************************************************
                              Functions
******************************************************************************/

function parseNum(v: string): number {
  return Number.parseFloat(v.replace(/[^\d.]/g, "")) || 0
}

function formatPrice(v: string): string {
  if (!v) return ""
  const num = Number.parseInt(v, 10)
  return Number.isNaN(num) ? "" : num.toLocaleString("en-GB")
}

/** Merge prefill values (e.g. from the landing page) into the form's default state. */
function buildInitialFields(
  initialValues?: MortgageInitialValues,
): typeof INITIAL_STATE {
  if (!initialValues?.propertyPrice || initialValues.propertyPrice <= 0)
    return INITIAL_STATE

  const percent = initialValues.downPaymentPercent ?? 20
  const synced = syncDownPayment(
    initialValues.propertyPrice,
    undefined,
    percent,
  )

  return {
    ...INITIAL_STATE,
    propertyPrice: String(initialValues.propertyPrice),
    downPaymentAmount:
      synced.amount > 0 ? String(Math.round(synced.amount)) : "",
    downPaymentPercent:
      synced.percent > 0 ? String(Math.round(synced.percent * 10) / 10) : "",
    interestRate:
      initialValues.interestRate !== undefined
        ? String(initialValues.interestRate)
        : INITIAL_STATE.interestRate,
    initialRepaymentRate:
      initialValues.initialRepaymentRate !== undefined
        ? String(initialValues.initialRepaymentRate)
        : INITIAL_STATE.initialRepaymentRate,
    fixedRatePeriod:
      initialValues.fixedRatePeriod !== undefined
        ? String(initialValues.fixedRatePeriod)
        : INITIAL_STATE.fixedRatePeriod,
  }
}

/******************************************************************************
                              Components
******************************************************************************/

function MortgageAmortisationForm(props: Readonly<IProps>) {
  const { onCalculate, initialValues } = props
  const [fields, setFields] = useState(() => buildInitialFields(initialValues))
  const [showAdvanced, setShowAdvanced] = useState(false)
  const [showErrors, setShowErrors] = useState(false)

  const update = (key: keyof typeof fields, v: string) =>
    setFields((prev) => ({ ...prev, [key]: v }))

  const handlePropertyPriceChange = (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const raw = e.target.value.replace(/[^\d]/g, "")
    const price = parseNum(raw)
    const synced =
      fields.downPaymentMode === "percent"
        ? syncDownPayment(price, undefined, parseNum(fields.downPaymentPercent))
        : syncDownPayment(price, parseNum(fields.downPaymentAmount))

    setFields((prev) => ({
      ...prev,
      propertyPrice: raw,
      downPaymentAmount:
        synced.amount > 0 ? String(Math.round(synced.amount)) : "",
      downPaymentPercent:
        synced.percent > 0 ? String(Math.round(synced.percent * 10) / 10) : "",
    }))
  }

  const handleDownPaymentAmountChange = (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const raw = e.target.value.replace(/[^\d]/g, "")
    const synced = syncDownPayment(
      parseNum(fields.propertyPrice),
      parseNum(raw),
    )
    setFields((prev) => ({
      ...prev,
      downPaymentAmount: raw,
      downPaymentPercent:
        synced.percent > 0 ? String(Math.round(synced.percent * 10) / 10) : "",
      downPaymentMode: "amount",
    }))
  }

  const handleDownPaymentPercentChange = (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const raw = e.target.value
    const synced = syncDownPayment(
      parseNum(fields.propertyPrice),
      undefined,
      parseNum(raw),
    )
    setFields((prev) => ({
      ...prev,
      downPaymentPercent: raw,
      downPaymentAmount:
        synced.amount > 0 ? String(Math.round(synced.amount)) : "",
      downPaymentMode: "percent",
    }))
  }

  const errors = {
    propertyPrice: parseNum(fields.propertyPrice) <= 0,
    interestRate: parseNum(fields.interestRate) <= 0,
    repaymentRate: parseNum(fields.initialRepaymentRate) <= 0,
  }

  const isValid = !Object.values(errors).some(Boolean)

  const handleSubmit = () => {
    if (!isValid) {
      setShowErrors(true)
      // Take the user to the first field that needs a value.
      const firstInvalid = errors.propertyPrice
        ? "propertyPrice"
        : errors.interestRate
          ? "interestRate"
          : "initialRepaymentRate"
      document.getElementById(firstInvalid)?.focus()
      return
    }
    setShowErrors(false)
    const price = parseNum(fields.propertyPrice)
    const input: MortgageInput = {
      propertyPrice: price,
      downPaymentAmount: parseNum(fields.downPaymentAmount),
      downPaymentPercent: parseNum(fields.downPaymentPercent),
      interestRate: parseNum(fields.interestRate),
      initialRepaymentRate: parseNum(fields.initialRepaymentRate),
      fixedRatePeriod: Number.parseInt(fields.fixedRatePeriod, 10),
      specialRepaymentPercent: parseNum(fields.specialRepaymentPercent),
    }
    onCalculate(input)
  }

  const handleReset = () => {
    setFields(INITIAL_STATE)
    setShowErrors(false)
  }

  return (
    <div className="space-y-10">
      <CalculatorSection title="The loan" flush>
        <FormRow
          htmlFor="propertyPrice"
          label="Property price (€)"
          hint="e.g. 400,000"
          error={
            showErrors && errors.propertyPrice
              ? "Enter the property price, e.g. 400,000"
              : undefined
          }
        >
          <Input
            id="propertyPrice"
            type="text"
            inputMode="numeric"
            value={formatPrice(fields.propertyPrice)}
            onChange={handlePropertyPriceChange}
            aria-invalid={showErrors && errors.propertyPrice ? true : undefined}
            className={cn(
              showErrors && errors.propertyPrice && "border-destructive",
            )}
          />
        </FormRow>
        <FormRow
          htmlFor="downPayment"
          label="Down payment (€)"
          tooltip="Your equity contribution (Eigenkapital) — enter 0 for 100% financing"
        >
          <div className="flex gap-2">
            <div className="flex-1">
              <Input
                id="downPayment"
                type="text"
                inputMode="numeric"
                placeholder="0"
                value={formatPrice(fields.downPaymentAmount)}
                onChange={handleDownPaymentAmountChange}
              />
            </div>
            <div className="w-20">
              <Input
                type="text"
                inputMode="decimal"
                value={fields.downPaymentPercent}
                onChange={handleDownPaymentPercentChange}
                className="text-center"
                aria-label="Down payment percent"
              />
            </div>
            <span className="flex items-center text-sm text-muted-foreground">
              %
            </span>
          </div>
        </FormRow>
      </CalculatorSection>

      <CalculatorSection title="Interest and repayment">
        <FormRow
          htmlFor="interestRate"
          label="Interest rate (Sollzins)"
          tooltip="Annual nominal interest rate from your bank offer"
          error={
            showErrors && errors.interestRate
              ? "Enter an interest rate"
              : undefined
          }
        >
          <div className="flex items-center gap-2">
            <Input
              id="interestRate"
              type="number"
              min="0"
              max="15"
              step="0.1"
              value={fields.interestRate}
              onChange={(e) => update("interestRate", e.target.value)}
              className={cn(
                showErrors && errors.interestRate && "border-destructive",
              )}
            />
            <span className="text-sm text-muted-foreground">%</span>
          </div>
        </FormRow>
        <FormRow
          htmlFor="initialRepaymentRate"
          label="Initial repayment (Anfangstilgung)"
          tooltip="Starting annual repayment rate — higher means faster payoff"
          error={
            showErrors && errors.repaymentRate
              ? "Enter a repayment rate"
              : undefined
          }
        >
          <div className="flex items-center gap-2">
            <Input
              id="initialRepaymentRate"
              type="number"
              min="1"
              max="10"
              step="0.5"
              value={fields.initialRepaymentRate}
              onChange={(e) => update("initialRepaymentRate", e.target.value)}
              className={cn(
                showErrors && errors.repaymentRate && "border-destructive",
              )}
            />
            <span className="text-sm text-muted-foreground">%</span>
          </div>
        </FormRow>
        <FormRow
          htmlFor="fixedRatePeriod"
          label="Fixed rate period (Zinsbindung)"
          tooltip="Years the interest rate is locked — you'll need Anschlussfinanzierung after"
        >
          <Select
            value={fields.fixedRatePeriod}
            onValueChange={(v) => update("fixedRatePeriod", v)}
          >
            <SelectTrigger id="fixedRatePeriod" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {FIXED_RATE_OPTIONS.map((y) => (
                <SelectItem key={y} value={y}>
                  {y} years
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </FormRow>

        <button
          type="button"
          className="flex items-center gap-1 text-sm text-muted-foreground transition-colors hover:text-foreground"
          onClick={() => setShowAdvanced((p) => !p)}
          aria-expanded={showAdvanced}
        >
          More settings
          <ChevronDown
            aria-hidden="true"
            className={cn(
              "h-4 w-4 transition-transform",
              showAdvanced && "rotate-180",
            )}
          />
        </button>
        {showAdvanced && (
          <FormRow
            htmlFor="specialRepaymentPercent"
            label="Special repayment (Sondertilgung)"
            tooltip="Annual extra repayment as % of initial loan — typically 5% allowed"
          >
            <div className="flex items-center gap-2">
              <Input
                id="specialRepaymentPercent"
                type="number"
                min="0"
                max="10"
                step="1"
                value={fields.specialRepaymentPercent}
                onChange={(e) =>
                  update("specialRepaymentPercent", e.target.value)
                }
              />
              <span className="text-sm text-muted-foreground">%</span>
            </div>
          </FormRow>
        )}

        <div className="flex flex-wrap items-center gap-2 pt-2">
          <Button
            size="lg"
            className="px-5"
            onClick={handleSubmit}
            data-primary-cta=""
          >
            Show my monthly payment
          </Button>
          <Button
            variant="ghost"
            className="text-muted-foreground"
            onClick={handleReset}
          >
            Start again
          </Button>
        </div>
      </CalculatorSection>
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { MortgageAmortisationForm }
export type { MortgageInitialValues }
