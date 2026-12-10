/**
 * Quick Profile — Section 1 of Mortgage Eligibility Checker
 * Shows lender access overview based on residency, employment type and property use.
 * Data sourced from BaFin guidelines, Stiftung Warentest, and lender policy research.
 */

import { Link } from "@tanstack/react-router"
import { ArrowRight } from "lucide-react"
import { useState } from "react"
import {
  ANALYTICS_CALCULATORS,
  ANALYTICS_EVENTS,
} from "@/common/constants/analyticsEvents"
import { FEATURES } from "@/common/constants/features"
import { Badge } from "@/components/ui/badge"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import useTrackOnFirstChange from "@/hooks/useTrackOnFirstChange"
import {
  CalculatorEmptyState,
  CalculatorList,
  CalculatorNote,
  CalculatorSubheading,
} from "../common/CalculatorLayout"
import { FormRow } from "../common/FormRow"
import {
  ELIGIBILITY_PROFILES,
  NATIONALITY_GROUP_LABELS,
  STATUS_LABELS,
} from "../MortgageEligibilityGuide/eligibilityData"
import type {
  EmploymentType,
  ILenderResult,
  NationalityGroup,
  PropertyUse,
} from "../MortgageEligibilityGuide/types"

// ***************************************************************************
//                              Constants
// ***************************************************************************

const EMPLOYMENT_TYPE_LABELS: Record<EmploymentType, string> = {
  employed: "Employed (permanent or fixed-term contract)",
  self_employed: "Self-employed (2+ years of tax returns)",
  freelance: "Freelancer / contractor",
  non_german_income: "Income from abroad (no German employer)",
}

const PROPERTY_USE_LABELS: Record<PropertyUse, string> = {
  primary: "Primary residence (I will live in it)",
  rental: "Rental investment (I will rent it out)",
}

// ***************************************************************************
//                              Components
// ***************************************************************************

interface ILenderRowProps {
  result: ILenderResult
  propertyUse: PropertyUse
}

function LenderRow(props: Readonly<ILenderRowProps>) {
  const { result, propertyUse } = props

  const ltv =
    result.maxLtv != null && propertyUse === "rental"
      ? result.maxLtv - 5
      : result.maxLtv

  const down =
    result.minDownPayment != null && propertyUse === "rental"
      ? result.minDownPayment + 5
      : result.minDownPayment

  return (
    <li className="flex flex-col gap-2 border-b py-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-medium">{result.lenderType}</p>
          <p className="text-xs text-muted-foreground">
            {result.lenderExamples}
          </p>
        </div>
        <Badge
          variant={
            result.eligibility === "not_available" ? "destructive" : "outline"
          }
        >
          {STATUS_LABELS[result.eligibility]}
        </Badge>
      </div>
      {ltv != null && (
        <div className="flex gap-4 text-xs text-muted-foreground tabular-nums">
          <span>
            Max LTV: <span className="font-medium text-foreground">{ltv}%</span>
          </span>
          <span>
            Min down payment:{" "}
            <span className="font-medium text-foreground">{down}%</span>
          </span>
        </div>
      )}
      {result.notes.length > 0 && (
        <ul className="space-y-0.5 pl-4 text-xs text-muted-foreground">
          {result.notes.map((note, i) => (
            <li
              key={`${result.lenderType}-note-${i}`}
              className="list-outside list-disc"
            >
              {note}
            </li>
          ))}
        </ul>
      )}
    </li>
  )
}

interface IResultsProps {
  nationalityGroup: NationalityGroup
  employmentType: EmploymentType
  propertyUse: PropertyUse
}

const LINK_CLASS =
  "inline-flex items-center gap-1.5 text-sm font-medium underline underline-offset-4 hover:text-primary"

function EligibilityResults(props: Readonly<IResultsProps>) {
  const { nationalityGroup, employmentType, propertyUse } = props
  const profile = ELIGIBILITY_PROFILES[nationalityGroup]
  const employmentNotes = profile.employmentNotes[employmentType]

  return (
    <div className="space-y-8 border-t pt-6" data-testid="lender-access-result">
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <Badge
            variant={
              profile.overallStatus === "not_available"
                ? "destructive"
                : "default"
            }
            className="text-sm"
          >
            {STATUS_LABELS[profile.overallStatus]}
          </Badge>
          {propertyUse === "rental" && (
            <Badge variant="outline">
              Rental property — LTV reduced by ~5%
            </Badge>
          )}
        </div>
        <p className="text-sm leading-relaxed">{profile.summary}</p>
        {propertyUse === "rental" && (
          <CalculatorNote>
            <p>{profile.rentalNote}</p>
          </CalculatorNote>
        )}
        {employmentNotes.length > 0 && (
          <CalculatorNote>
            <ul className="space-y-1">
              {employmentNotes.map((note, i) => (
                <li key={`emp-note-${i}`}>{note}</li>
              ))}
            </ul>
          </CalculatorNote>
        )}
      </div>

      <div className="space-y-2">
        <CalculatorSubheading>Key requirements</CalculatorSubheading>
        <p className="text-sm text-muted-foreground">
          Documents and criteria lenders will assess
        </p>
        <CalculatorList items={profile.keyRequirements} />
      </div>

      <div className="space-y-2">
        <CalculatorSubheading>Lender breakdown</CalculatorSubheading>
        <p className="text-sm text-muted-foreground">
          Typical access by lender type for your profile
        </p>
        <ul className="border-t">
          {profile.lenders.map((lender) => (
            <LenderRow
              key={lender.lenderType}
              result={lender}
              propertyUse={propertyUse}
            />
          ))}
        </ul>
      </div>

      <div className="space-y-2">
        <CalculatorSubheading>Next steps</CalculatorSubheading>
        <p className="text-sm text-muted-foreground">
          Get a score out of 100 from your own finances in the assessment below.
        </p>
        <div className="flex flex-col items-start gap-2">
          <Link
            to="/calculators"
            search={{ tab: "mortgage" }}
            className={LINK_CLASS}
          >
            Work out your monthly repayments
            <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
          </Link>
          {FEATURES.professionals && (
            <Link to="/professionals" className={LINK_CLASS}>
              Find a mortgage broker or financial advisor in our directory
              <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
            </Link>
          )}
        </div>
      </div>
    </div>
  )
}

// ***************************************************************************
//                              Main Component
// ***************************************************************************

function QuickProfile() {
  const [nationalityGroup, setNationalityGroup] = useState<
    NationalityGroup | ""
  >("")
  const [employmentType, setEmploymentType] = useState<EmploymentType | "">("")
  const [propertyUse, setPropertyUse] = useState<PropertyUse | "">("")

  const isComplete =
    nationalityGroup !== "" && employmentType !== "" && propertyUse !== ""
  useTrackOnFirstChange(
    `${nationalityGroup}|${employmentType}|${propertyUse}`,
    isComplete,
    ANALYTICS_EVENTS.calculatorUsed,
    { calculator: ANALYTICS_CALCULATORS.mortgageEligibility },
  )

  return (
    <div className="space-y-6">
      <p className="text-sm text-muted-foreground">
        This guide covers typical lender policies. Individual decisions vary — a
        mortgage broker can assess your own case.
      </p>
      <div className="space-y-4">
        <FormRow htmlFor="qp-nationality" label="Nationality or residence">
          <Select
            value={nationalityGroup}
            onValueChange={(v) => setNationalityGroup(v as NationalityGroup)}
          >
            <SelectTrigger id="qp-nationality" className="w-full">
              <SelectValue placeholder="Select your status…" />
            </SelectTrigger>
            <SelectContent>
              {(
                Object.entries(NATIONALITY_GROUP_LABELS) as [
                  NationalityGroup,
                  string,
                ][]
              ).map(([value, label]) => (
                <SelectItem key={value} value={value}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </FormRow>

        <FormRow htmlFor="qp-employment" label="Employment type">
          <Select
            value={employmentType}
            onValueChange={(v) => setEmploymentType(v as EmploymentType)}
          >
            <SelectTrigger id="qp-employment" className="w-full">
              <SelectValue placeholder="Select employment type…" />
            </SelectTrigger>
            <SelectContent>
              {(
                Object.entries(EMPLOYMENT_TYPE_LABELS) as [
                  EmploymentType,
                  string,
                ][]
              ).map(([value, label]) => (
                <SelectItem key={value} value={value}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </FormRow>

        <FormRow htmlFor="qp-property-use" label="Intended property use">
          <Select
            value={propertyUse}
            onValueChange={(v) => setPropertyUse(v as PropertyUse)}
          >
            <SelectTrigger id="qp-property-use" className="w-full">
              <SelectValue placeholder="Select property use…" />
            </SelectTrigger>
            <SelectContent>
              {(
                Object.entries(PROPERTY_USE_LABELS) as [PropertyUse, string][]
              ).map(([value, label]) => (
                <SelectItem key={value} value={value}>
                  {label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </FormRow>
      </div>

      {isComplete ? (
        <EligibilityResults
          nationalityGroup={nationalityGroup as NationalityGroup}
          employmentType={employmentType as EmploymentType}
          propertyUse={propertyUse as PropertyUse}
        />
      ) : (
        <CalculatorEmptyState>
          Answer the three questions to see which lenders fit your situation.
        </CalculatorEmptyState>
      )}
    </div>
  )
}

// ***************************************************************************
//                              Export
// ***************************************************************************

export { QuickProfile }
