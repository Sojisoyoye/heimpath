/**
 * Quick Profile — Section 1 of Mortgage Eligibility Checker
 * Shows lender access overview based on residency, employment type and property use.
 * Data sourced from BaFin guidelines, Stiftung Warentest, and lender policy research.
 */

import { Link } from "@tanstack/react-router"
import { ArrowRight } from "lucide-react"
import { useState } from "react"
import { useTranslation } from "react-i18next"
import {
  ANALYTICS_CALCULATORS,
  ANALYTICS_EVENTS,
} from "@/common/constants/analyticsEvents"
import { FEATURES } from "@/common/constants/features"
import { formatRate } from "@/common/utils/formatters"
import { Badge } from "@/components/ui/badge"
import useTrackOnFirstChange from "@/hooks/useTrackOnFirstChange"
import {
  CalculatorEmptyState,
  CalculatorList,
  CalculatorNote,
  CalculatorSubheading,
} from "../common/CalculatorLayout"
import { FormRow } from "../common/FormRow"
import { OptionSelect } from "../common/OptionSelect"
import { ELIGIBILITY_PROFILES } from "../MortgageEligibilityGuide/eligibilityData"
import type {
  EmploymentType,
  ILenderResult,
  NationalityGroup,
  PropertyUse,
} from "../MortgageEligibilityGuide/types"

// ***************************************************************************
//                              Constants
// ***************************************************************************

/*
 * Option values in display order; labels are in calculators.json
 * (eligibility.quick). The profile texts (summary, notes, requirements,
 * lenders) come from the eligibility guide's data and stay in English.
 */
const NATIONALITY_GROUPS: readonly NationalityGroup[] = [
  "eu_eea",
  "non_eu_permanent",
  "non_eu_limited",
  "non_resident",
]

const EMPLOYMENT_TYPES: readonly EmploymentType[] = [
  "employed",
  "self_employed",
  "freelance",
  "non_german_income",
]

const PROPERTY_USES: readonly PropertyUse[] = ["primary", "rental"]

// ***************************************************************************
//                              Components
// ***************************************************************************

interface ILenderRowProps {
  result: ILenderResult
  propertyUse: PropertyUse
}

function LenderRow(props: Readonly<ILenderRowProps>) {
  const { result, propertyUse } = props
  const { t } = useTranslation("calculators")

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
          {t(`eligibility.quick.status.${result.eligibility}`)}
        </Badge>
      </div>
      {ltv != null && (
        <div className="flex gap-4 text-xs text-muted-foreground tabular-nums">
          <span>
            {t("eligibility.quick.maxLtv")}{" "}
            <span className="font-medium text-foreground">
              {formatRate(ltv)}
            </span>
          </span>
          <span>
            {t("eligibility.quick.minDownPayment")}{" "}
            <span className="font-medium text-foreground">
              {down == null ? "" : formatRate(down)}
            </span>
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
  const { t } = useTranslation("calculators")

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
            {t(`eligibility.quick.status.${profile.overallStatus}`)}
          </Badge>
          {propertyUse === "rental" && (
            <Badge variant="outline">
              {t("eligibility.quick.rentalBadge")}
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
        <CalculatorSubheading>
          {t("eligibility.quick.keyRequirements")}
        </CalculatorSubheading>
        <p className="text-sm text-muted-foreground">
          {t("eligibility.quick.keyRequirementsHint")}
        </p>
        <CalculatorList items={profile.keyRequirements} />
      </div>

      <div className="space-y-2">
        <CalculatorSubheading>
          {t("eligibility.quick.lenderBreakdown")}
        </CalculatorSubheading>
        <p className="text-sm text-muted-foreground">
          {t("eligibility.quick.lenderBreakdownHint")}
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
        <CalculatorSubheading>
          {t("eligibility.quick.nextSteps")}
        </CalculatorSubheading>
        <p className="text-sm text-muted-foreground">
          {t("eligibility.quick.nextStepsHint")}
        </p>
        <div className="flex flex-col items-start gap-2">
          <Link
            to="/calculators"
            search={{ tab: "mortgage" }}
            className={LINK_CLASS}
          >
            {t("eligibility.quick.repaymentsLink")}
            <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
          </Link>
          {FEATURES.professionals && (
            <Link to="/professionals" className={LINK_CLASS}>
              {t("eligibility.quick.brokerLink")}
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
  const { t } = useTranslation("calculators")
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
        {t("eligibility.quick.intro")}
      </p>
      <div className="space-y-4">
        <FormRow
          htmlFor="qp-nationality"
          label={t("eligibility.quick.nationalityLabel")}
        >
          <OptionSelect
            id="qp-nationality"
            value={nationalityGroup}
            onChange={setNationalityGroup}
            options={NATIONALITY_GROUPS}
            getLabel={(v) => t(`eligibility.quick.nationality.${v}`)}
            placeholder={t("eligibility.quick.nationalityPlaceholder")}
          />
        </FormRow>

        <FormRow
          htmlFor="qp-employment"
          label={t("eligibility.quick.employmentLabel")}
        >
          <OptionSelect
            id="qp-employment"
            value={employmentType}
            onChange={setEmploymentType}
            options={EMPLOYMENT_TYPES}
            getLabel={(v) => t(`eligibility.quick.employment.${v}`)}
            placeholder={t("eligibility.quick.employmentPlaceholder")}
          />
        </FormRow>

        <FormRow
          htmlFor="qp-property-use"
          label={t("eligibility.quick.propertyUseLabel")}
        >
          <OptionSelect
            id="qp-property-use"
            value={propertyUse}
            onChange={setPropertyUse}
            options={PROPERTY_USES}
            getLabel={(v) => t(`eligibility.quick.propertyUse.${v}`)}
            placeholder={t("eligibility.quick.propertyUsePlaceholder")}
          />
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
          {t("eligibility.quick.empty")}
        </CalculatorEmptyState>
      )}
    </div>
  )
}

// ***************************************************************************
//                              Export
// ***************************************************************************

export { QuickProfile }
