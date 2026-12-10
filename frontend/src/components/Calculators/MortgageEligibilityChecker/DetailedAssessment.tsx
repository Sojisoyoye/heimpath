/**
 * Detailed Assessment — Section 2 of Mortgage Eligibility Checker
 * Numeric mortgage eligibility scoring with loan estimates and document checklist.
 */

import { Link } from "@tanstack/react-router"
import { ArrowRight } from "lucide-react"
import { useMemo, useState } from "react"
import { useTranslation } from "react-i18next"
import {
  ANALYTICS_CALCULATORS,
  ANALYTICS_EVENTS,
} from "@/common/constants/analyticsEvents"
import { cn, formatEur } from "@/common/utils"
import {
  formatNumber,
  formatRate,
  PERCENT_FORMATTER,
} from "@/common/utils/formatters"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import {
  useDeleteFinancingAssessment,
  useSaveFinancingAssessment,
} from "@/hooks/mutations/useCalculatorMutations"
import { useUserFinancingAssessments } from "@/hooks/queries/useCalculatorQueries"
import useCustomToast from "@/hooks/useCustomToast"
import useTrackOnFirstChange from "@/hooks/useTrackOnFirstChange"
import type { Resources } from "@/i18n/resources"
import type {
  EmploymentStatus,
  FinancingAssessmentInput,
  FinancingResidencyStatus,
  SchufaRating,
} from "@/models/calculator"
import { handleError } from "@/utils"
import { StartAgainButton } from "../common/CalculatorActions"
import {
  CalculatorEmptyState,
  CalculatorSubheading,
  KeyNumberStrip,
  ResultRows,
} from "../common/CalculatorLayout"
import { FormRow } from "../common/FormRow"
import { OptionSelect } from "../common/OptionSelect"
import { ShareLinkControl } from "../common/ShareLink"
import {
  DocumentChecklist,
  type IAssessmentScores,
  ScoreBreakdown,
  StrengthsAndImprovements,
} from "./AssessmentResult"
import { AdvisoryList } from "./AssessmentResult/AdvisoryList"
import { likelihoodText } from "./AssessmentResult/LikelihoodBadge"
import { SCHUFA_OPTIONS } from "./assessmentOptions"
import { SavedAssessments } from "./SavedAssessments"
import {
  bestLenderTerms,
  EMPTY_PROFILE,
  type ILenderTerms,
  type ISharedProfile,
} from "./sharedProfile"

// ***************************************************************************
//                              Types
// ***************************************************************************

type DetailedCopy = Resources["calculators"]["eligibility"]["detailed"]
type StrengthKey = keyof DetailedCopy["strengths"]
type ImprovementKey = keyof DetailedCopy["improvements"]
type DocumentKey = keyof DetailedCopy["documents"]
type TipKey = keyof DetailedCopy["tips"]

/** Advice and documents are keys into calculators.json, shown translated. */
interface AssessmentResults {
  /** Lender maximum (percent) that capped the loan, if it did. */
  ltvCappedAt: number | null
  employmentScore: number
  incomeRatioScore: number
  downPaymentScore: number
  schufaScore: number
  residencyScore: number
  yearsBonusScore: number
  totalScore: number
  likelihoodLabel: string
  maxLoanEstimate: number
  recommendedDownPaymentPercent: number
  expectedRateMin: number
  expectedRateMax: number
  ltvRatio: number
  strengths: StrengthKey[]
  improvements: ImprovementKey[]
  documentChecklist: DocumentKey[]
}

interface WizardInputs {
  employmentStatus: EmploymentStatus | ""
  employmentYears: string
  monthlyNetIncome: string
  monthlyDebt: string
  availableDownPayment: string
  schufaRating: SchufaRating | ""
  residencyStatus: FinancingResidencyStatus | ""
}

// ***************************************************************************
//                              Constants
// ***************************************************************************

const ASSUMED_PROPERTY_PRICE = 300_000

type BankStatus = "yes" | "limited" | "unlikely"

interface BankEntry {
  bank: string
  status: BankStatus
}

const BANK_COMPATIBILITY: Record<FinancingResidencyStatus, BankEntry[]> = {
  german_citizen: [
    { bank: "Sparkasse", status: "yes" },
    { bank: "Deutsche Bank", status: "yes" },
    { bank: "ING-DiBa", status: "yes" },
    { bank: "Commerzbank", status: "yes" },
    { bank: "Online Banks (N26/DKB)", status: "yes" },
  ],
  eu_citizen: [
    { bank: "Sparkasse", status: "yes" },
    { bank: "Deutsche Bank", status: "yes" },
    { bank: "ING-DiBa", status: "yes" },
    { bank: "Commerzbank", status: "yes" },
    { bank: "Online Banks (N26/DKB)", status: "limited" },
  ],
  permanent_resident: [
    { bank: "Sparkasse", status: "yes" },
    { bank: "Deutsche Bank", status: "yes" },
    { bank: "ING-DiBa", status: "yes" },
    { bank: "Commerzbank", status: "yes" },
    { bank: "Online Banks (N26/DKB)", status: "limited" },
  ],
  temporary_resident: [
    { bank: "Sparkasse", status: "limited" },
    { bank: "Deutsche Bank", status: "limited" },
    { bank: "ING-DiBa", status: "limited" },
    { bank: "Commerzbank", status: "limited" },
    { bank: "Online Banks (N26/DKB)", status: "unlikely" },
  ],
  non_eu: [
    { bank: "Sparkasse", status: "limited" },
    { bank: "Deutsche Bank", status: "limited" },
    { bank: "ING-DiBa", status: "unlikely" },
    { bank: "Commerzbank", status: "unlikely" },
    { bank: "Online Banks (N26/DKB)", status: "unlikely" },
  ],
  non_resident: [
    { bank: "Sparkasse", status: "unlikely" },
    { bank: "Deutsche Bank", status: "limited" },
    { bank: "ING-DiBa", status: "unlikely" },
    { bank: "Commerzbank", status: "unlikely" },
    { bank: "Online Banks (N26/DKB)", status: "unlikely" },
  ],
}

/** The one bank group with a translated name; the rest are brand names. */
const ONLINE_BANKS = "Online Banks (N26/DKB)"

/** Tips per residency status, in order (eligibility.detailed.tips). */
const FINANCING_TIPS: Record<FinancingResidencyStatus, TipKey[]> = {
  german_citizen: ["compareRates", "sondertilgung", "kfw"],
  eu_citizen: ["registerEarly", "schufaHistory", "euCreditHistory"],
  permanent_resident: ["niederlassung", "employmentHistory", "bausparvertrag"],
  temporary_resident: ["longTermIntent", "coSigner", "extraDocs"],
  non_eu: ["internationalBanks", "broker", "schufaEarly"],
  non_resident: [
    "representative",
    "higherRates",
    "germanAccount",
    "internationalBrokers",
  ],
}

// ***************************************************************************
//                              Functions
// ***************************************************************************

function parseNumber(value: string): number {
  const cleaned = value.replace(/[^\d.]/g, "")
  return Number.parseFloat(cleaned) || 0
}

/** "4000" -> "4,000" for display; the state keeps plain digits. */
function formatAmount(value: string): string {
  return value ? formatNumber(Number.parseInt(value, 10)) : ""
}

function scoreEmployment(status: EmploymentStatus): number {
  const scores: Record<EmploymentStatus, number> = {
    civil_servant: 20,
    permanent: 18,
    fixed_term: 10,
    self_employed: 8,
    freelance: 6,
  }
  return scores[status] ?? 5
}

function scoreIncomeRatio(income: number, debt: number): number {
  if (income <= 0) return 0
  const ratio = debt / income
  if (ratio <= 0.15) return 20
  if (ratio <= 0.25) return 16
  if (ratio <= 0.35) return 12
  if (ratio <= 0.45) return 6
  return 2
}

function scoreDownPayment(dp: number): number {
  const pct = dp / ASSUMED_PROPERTY_PRICE
  if (pct >= 0.3) return 20
  if (pct >= 0.2) return 16
  if (pct >= 0.1) return 12
  if (pct >= 0.05) return 6
  return 2
}

function scoreSchufa(rating: SchufaRating): number {
  const scores: Record<SchufaRating, number> = {
    excellent: 15,
    good: 12,
    acceptable: 9,
    sufficient: 5,
    insufficient: 2,
    unknown: 3,
  }
  return scores[rating] ?? 3
}

function scoreResidency(status: FinancingResidencyStatus): number {
  const scores: Record<FinancingResidencyStatus, number> = {
    german_citizen: 15,
    eu_citizen: 13,
    permanent_resident: 11,
    temporary_resident: 6,
    non_eu: 4,
    non_resident: 2,
  }
  return scores[status] ?? 4
}

function scoreEmploymentYears(years: number): number {
  if (years >= 5) return 10
  if (years >= 3) return 8
  if (years >= 2) return 6
  if (years >= 1) return 4
  return 2
}

function likelihoodLabel(score: number): string {
  if (score >= 80) return "High"
  if (score >= 60) return "Good"
  if (score >= 40) return "Moderate"
  if (score >= 20) return "Low"
  return "Very Low"
}

function estimateMaxLoan(income: number, debt: number): number {
  const disposable = income - debt
  if (disposable <= 0) return 0
  return Math.round(disposable * 100)
}

function recommendedDpPercent(
  residency: FinancingResidencyStatus,
  schufa: SchufaRating,
): number {
  let base: number
  if (residency === "non_resident") {
    base = 40
  } else if (residency === "non_eu" || residency === "temporary_resident") {
    base = 30
  } else {
    base = 20
  }
  if (schufa === "insufficient" || schufa === "unknown") base += 5
  if (
    residency === "german_citizen" &&
    (schufa === "excellent" || schufa === "good")
  )
    base = 15
  return Math.min(base, 50)
}

function estimateRateRange(totalScore: number): [number, number] {
  if (totalScore >= 80) return [3.0, 3.8]
  if (totalScore >= 60) return [3.5, 4.5]
  if (totalScore >= 40) return [4.0, 5.5]
  if (totalScore >= 20) return [5.0, 7.0]
  return [6.0, 8.5]
}

function buildStrengths(scores: IAssessmentScores): StrengthKey[] {
  const strengths: StrengthKey[] = []
  if (scores.employmentScore >= 16) strengths.push("employment")
  if (scores.incomeRatioScore >= 16) strengths.push("incomeRatio")
  if (scores.downPaymentScore >= 16) strengths.push("downPayment")
  if (scores.schufaScore >= 12) strengths.push("schufa")
  if (scores.residencyScore >= 11) strengths.push("residency")
  if (scores.yearsBonusScore >= 8) strengths.push("tenure")
  return strengths
}

function buildImprovements(scores: IAssessmentScores): ImprovementKey[] {
  const improvements: ImprovementKey[] = []
  if (scores.employmentScore < 12) improvements.push("employment")
  if (scores.incomeRatioScore < 12) improvements.push("incomeRatio")
  if (scores.downPaymentScore < 12) improvements.push("downPayment")
  if (scores.schufaScore < 9) improvements.push("schufa")
  if (scores.residencyScore < 3) improvements.push("residencyNonResident")
  else if (scores.residencyScore < 11) improvements.push("residency")
  if (scores.yearsBonusScore < 6) improvements.push("tenure")
  return improvements
}

function buildDocumentChecklist(
  employmentStatus: EmploymentStatus,
  residencyStatus: FinancingResidencyStatus,
  hasDownPayment: boolean,
): DocumentKey[] {
  const docs: DocumentKey[] = [
    "passport",
    "payslips",
    "bankStatements",
    "schufaReport",
    "employmentContract",
    "taxReturns",
  ]
  if (
    employmentStatus === "self_employed" ||
    employmentStatus === "freelance"
  ) {
    docs.push("businessStatements", "taxAdvisorLetter", "businessRegistration")
  }
  if (
    residencyStatus === "temporary_resident" ||
    residencyStatus === "non_eu"
  ) {
    docs.push("residencePermit", "registrationCertificate")
  }
  if (residencyStatus === "non_resident") {
    docs.push(
      "homeTaxReturns",
      "foreignIncome",
      "powerOfAttorney",
      "fundsOrigin",
    )
  }
  if (residencyStatus === "eu_citizen") {
    docs.push("euRegistration")
  }
  if (hasDownPayment) {
    docs.push("downPaymentProof")
  }
  return docs
}

/**
 * Score and loan estimates. With lender terms (the lender access overview
 * for the same answers), the loan never exceeds the highest loan-to-value
 * a lender offers and the recommended down payment never falls below the
 * lowest down payment one asks for, so both sections agree (audit P1-13).
 */
function calculateAssessment(
  inputs: WizardInputs,
  terms: ILenderTerms | null = null,
): AssessmentResults | null {
  if (
    !inputs.employmentStatus ||
    !inputs.schufaRating ||
    !inputs.residencyStatus
  )
    return null
  const income = parseNumber(inputs.monthlyNetIncome)
  if (income <= 0) return null

  const debt = parseNumber(inputs.monthlyDebt)
  const dp = parseNumber(inputs.availableDownPayment)
  const years = parseNumber(inputs.employmentYears)

  const employmentScore = scoreEmployment(inputs.employmentStatus)
  const incomeRatioScore = scoreIncomeRatio(income, debt)
  const downPaymentScore = scoreDownPayment(dp)
  const schufaScore = scoreSchufa(inputs.schufaRating)
  const residencyScore = scoreResidency(inputs.residencyStatus)
  const yearsBonusScore = scoreEmploymentYears(years)

  const totalScore =
    Math.round(
      (employmentScore +
        incomeRatioScore +
        downPaymentScore +
        schufaScore +
        residencyScore +
        yearsBonusScore) *
        10,
    ) / 10

  const label = likelihoodLabel(totalScore)
  const incomeLoan = estimateMaxLoan(income, debt)
  const ltvLoan =
    terms && terms.maxLtv < 100
      ? Math.round((dp * terms.maxLtv) / (100 - terms.maxLtv))
      : Number.POSITIVE_INFINITY
  const maxLoan = Math.min(incomeLoan, ltvLoan)
  const recDp = Math.max(
    recommendedDpPercent(inputs.residencyStatus, inputs.schufaRating),
    terms?.minDownPayment ?? 0,
  )
  const [rateMin, rateMax] = estimateRateRange(totalScore)
  const ltvTotal = dp + maxLoan
  const ltv = ltvTotal > 0 ? maxLoan / ltvTotal : 0

  const scores: IAssessmentScores = {
    employmentScore,
    incomeRatioScore,
    downPaymentScore,
    schufaScore,
    residencyScore,
    yearsBonusScore,
  }

  return {
    ...scores,
    totalScore,
    likelihoodLabel: label,
    maxLoanEstimate: maxLoan,
    recommendedDownPaymentPercent: recDp,
    expectedRateMin: rateMin,
    expectedRateMax: rateMax,
    ltvRatio: ltv,
    ltvCappedAt: ltvLoan < incomeLoan && terms ? terms.maxLtv : null,
    strengths: buildStrengths(scores),
    improvements: buildImprovements(scores),
    documentChecklist: buildDocumentChecklist(
      inputs.employmentStatus,
      inputs.residencyStatus,
      dp > 0,
    ),
  }
}

// ***************************************************************************
//                              Components
// ***************************************************************************

function BankCompatibilityTable(props: {
  residencyStatus: FinancingResidencyStatus
}) {
  const banks = BANK_COMPATIBILITY[props.residencyStatus]
  const { t } = useTranslation("calculators")

  return (
    <div className="space-y-2">
      <CalculatorSubheading>
        {t("eligibility.detailed.bankCompatibility")}
      </CalculatorSubheading>
      <ul className="border-t text-sm">
        {banks.map((entry) => (
          <li
            key={entry.bank}
            className="flex items-center justify-between gap-3 border-b py-2.5"
          >
            <span>
              {entry.bank === ONLINE_BANKS
                ? t("eligibility.detailed.onlineBanks")
                : entry.bank}
            </span>
            <Badge variant={entry.status === "yes" ? "default" : "outline"}>
              {t(`eligibility.detailed.bankStatus.${entry.status}`)}
            </Badge>
          </li>
        ))}
      </ul>
    </div>
  )
}

// ***************************************************************************
//                              Main Component
// ***************************************************************************

interface IDetailedAssessmentProps {
  /** Residency, employment and property use, asked once for both sections. */
  profile: ISharedProfile
  onProfileChange: (profile: ISharedProfile) => void
}

function DetailedAssessment(props: Readonly<IDetailedAssessmentProps>) {
  const { profile, onProfileChange } = props
  const { t } = useTranslation("calculators")
  const [ownInputs, setInputs] = useState<WizardInputs>({
    employmentStatus: "",
    employmentYears: "",
    monthlyNetIncome: "",
    monthlyDebt: "",
    availableDownPayment: "",
    schufaRating: "",
    residencyStatus: "",
  })

  const [saveName, setSaveName] = useState("")
  // The assessment just saved, with the inputs it was saved from
  const [saved, setSaved] = useState<{
    id: string
    shareId?: string | null
    inputs: WizardInputs
  } | null>(null)

  const { showSuccessToast, showErrorToast } = useCustomToast()
  const saveAssessment = useSaveFinancingAssessment()
  const deleteAssessment = useDeleteFinancingAssessment()
  const { data: savedAssessments } = useUserFinancingAssessments()

  const inputs = useMemo<WizardInputs>(
    () => ({
      ...ownInputs,
      employmentStatus: profile.employment,
      residencyStatus: profile.residency,
    }),
    [ownInputs, profile.employment, profile.residency],
  )
  const terms = useMemo(
    () =>
      profile.residency
        ? bestLenderTerms(profile.residency, profile.propertyUse || "primary")
        : null,
    [profile.residency, profile.propertyUse],
  )
  const results = useMemo(
    () => calculateAssessment(inputs, terms),
    [inputs, terms],
  )
  const strengths =
    results?.strengths.map((k) => t(`eligibility.detailed.strengths.${k}`)) ??
    []
  const improvements =
    results?.improvements.map((k) =>
      t(`eligibility.detailed.improvements.${k}`),
    ) ?? []
  const documents =
    results?.documentChecklist.map((k) =>
      t(`eligibility.detailed.documents.${k}`),
    ) ?? []
  useTrackOnFirstChange(inputs, !!results, ANALYTICS_EVENTS.calculatorUsed, {
    calculator: ANALYTICS_CALCULATORS.mortgageEligibility,
  })

  const handlePriceInput = (
    key: keyof WizardInputs,
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const value = e.target.value.replace(/[^\d]/g, "")
    setInputs((prev) => ({ ...prev, [key]: value }))
  }

  const updateInput = <K extends keyof WizardInputs>(
    key: K,
    value: WizardInputs[K],
  ) => setInputs((prev) => ({ ...prev, [key]: value }))

  const handleReset = () => {
    setInputs({
      employmentStatus: "",
      employmentYears: "",
      monthlyNetIncome: "",
      monthlyDebt: "",
      availableDownPayment: "",
      schufaRating: "",
      residencyStatus: "",
    })
    onProfileChange(EMPTY_PROFILE)
    setSaved(null)
  }

  const handleExport = () => {
    if (!results) return
    const data = {
      inputs,
      results: {
        ...results,
        strengths,
        improvements,
        documentChecklist: documents,
      },
      generatedAt: new Date().toISOString(),
    }
    const blob = new Blob([JSON.stringify(data, null, 2)], {
      type: "application/json",
    })
    const url = URL.createObjectURL(blob)
    const link = document.createElement("a")
    link.href = url
    link.download = `financing-assessment-${Date.now()}.json`
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
  }

  const handleSave = () => {
    if (
      !results ||
      !inputs.employmentStatus ||
      !inputs.schufaRating ||
      !inputs.residencyStatus
    )
      return
    const input: FinancingAssessmentInput = {
      name: saveName || undefined,
      employmentStatus: inputs.employmentStatus,
      employmentYears: parseNumber(inputs.employmentYears),
      monthlyNetIncome: parseNumber(inputs.monthlyNetIncome),
      monthlyDebt: parseNumber(inputs.monthlyDebt),
      availableDownPayment: parseNumber(inputs.availableDownPayment),
      schufaRating: inputs.schufaRating,
      residencyStatus: inputs.residencyStatus,
    }
    saveAssessment.mutate(input, {
      onSuccess: (record) => {
        setSaveName("")
        showSuccessToast(t("eligibility.detailed.savedToast"))
        setSaved({ id: record.id, shareId: record.shareId, inputs })
      },
      onError: handleError.bind(showErrorToast),
    })
  }

  const handleDelete = (id: string) => {
    deleteAssessment.mutate(id, {
      onSuccess: () => showSuccessToast(t("eligibility.detailed.deletedToast")),
    })
  }

  return (
    <div className="space-y-6">
      <div className="space-y-4">
        <FormRow
          htmlFor="da-employmentYears"
          label={t("eligibility.detailed.yearsLabel")}
        >
          <Input
            id="da-employmentYears"
            type="number"
            placeholder={t("eligibility.detailed.yearsPlaceholder")}
            min="0"
            max="50"
            value={inputs.employmentYears}
            onChange={(e) =>
              setInputs((prev) => ({
                ...prev,
                employmentYears: e.target.value,
              }))
            }
          />
        </FormRow>
        <FormRow
          htmlFor="da-monthlyNetIncome"
          label={t("eligibility.detailed.incomeLabel")}
        >
          <Input
            id="da-monthlyNetIncome"
            type="text"
            inputMode="numeric"
            placeholder={t("eligibility.detailed.incomePlaceholder")}
            value={formatAmount(inputs.monthlyNetIncome)}
            onChange={(e) => handlePriceInput("monthlyNetIncome", e)}
          />
        </FormRow>
        <FormRow
          htmlFor="da-monthlyDebt"
          label={t("eligibility.detailed.debtLabel")}
          hint={t("eligibility.detailed.debtHint")}
        >
          <Input
            id="da-monthlyDebt"
            type="text"
            inputMode="numeric"
            value={formatAmount(inputs.monthlyDebt)}
            onChange={(e) => handlePriceInput("monthlyDebt", e)}
          />
        </FormRow>
        <FormRow
          htmlFor="da-availableDownPayment"
          label={t("eligibility.detailed.downPaymentLabel")}
        >
          <Input
            id="da-availableDownPayment"
            type="text"
            inputMode="numeric"
            placeholder={t("eligibility.detailed.downPaymentPlaceholder")}
            value={formatAmount(inputs.availableDownPayment)}
            onChange={(e) => handlePriceInput("availableDownPayment", e)}
          />
        </FormRow>
        <FormRow
          htmlFor="da-schufaRating"
          label={t("eligibility.detailed.schufaLabel")}
        >
          <OptionSelect
            id="da-schufaRating"
            value={inputs.schufaRating}
            onChange={(v) => updateInput("schufaRating", v)}
            options={SCHUFA_OPTIONS}
            getLabel={(v) => t(`eligibility.detailed.schufaOptions.${v}`)}
            placeholder={t("eligibility.detailed.schufaPlaceholder")}
          />
        </FormRow>
        {/* Results update as you type, so there is no submit; the ghost
            button's padding is pulled back to line up with the labels. */}
        <div className="-ml-4">
          <StartAgainButton onClick={handleReset} />
        </div>
      </div>

      <div
        // The key number strip brings its own hairline
        className={cn("space-y-8", !results && "border-t pt-6")}
        aria-live="polite"
        data-testid="assessment-result"
      >
        {results ? (
          <>
            <div className="space-y-4">
              <KeyNumberStrip
                data-testid="assessment-key-numbers"
                numbers={[
                  {
                    label: t("eligibility.detailed.score"),
                    value: `${formatNumber(results.totalScore, 1)}/100`,
                    note: t("eligibility.detailed.likelihoodNote", {
                      label: likelihoodText(t, results.likelihoodLabel),
                    }),
                    isLoss: results.totalScore < 20,
                  },
                  {
                    label: t("eligibility.detailed.maxLoan"),
                    value: (
                      <span data-testid="assessment-max-loan">
                        {formatEur(results.maxLoanEstimate)}
                      </span>
                    ),
                    note: t("eligibility.detailed.maxLoanNote"),
                  },
                  {
                    label: t("eligibility.detailed.expectedRate"),
                    value: `${formatNumber(results.expectedRateMin)}–${formatRate(results.expectedRateMax)}`,
                    note: t("eligibility.detailed.perYear"),
                  },
                  {
                    label: t("eligibility.detailed.downPayment"),
                    value: (
                      <span data-testid="assessment-down-payment">
                        {formatRate(results.recommendedDownPaymentPercent)}
                      </span>
                    ),
                    note: t("eligibility.detailed.recommended"),
                  },
                ]}
              />
            </div>

            <ScoreBreakdown scores={results} />

            <ResultRows
              rows={[
                {
                  label: t("eligibility.detailed.ltv"),
                  hint:
                    results.ltvCappedAt == null
                      ? t("eligibility.detailed.ltvHint")
                      : t("eligibility.detailed.ltvCapped", {
                          ltv: formatRate(results.ltvCappedAt),
                        }),
                  value: (
                    <span data-testid="assessment-ltv">
                      {PERCENT_FORMATTER.format(results.ltvRatio)}
                    </span>
                  ),
                },
              ]}
            />

            {inputs.residencyStatus && (
              <BankCompatibilityTable
                residencyStatus={inputs.residencyStatus}
              />
            )}

            {inputs.residencyStatus && (
              <AdvisoryList
                title={t("eligibility.detailed.tipsTitle")}
                items={FINANCING_TIPS[inputs.residencyStatus].map((k) =>
                  t(`eligibility.detailed.tips.${k}`),
                )}
              />
            )}

            <StrengthsAndImprovements
              strengths={strengths}
              improvements={improvements}
            />

            <DocumentChecklist items={documents} />

            <p className="text-sm">
              {t("eligibility.detailed.paymentsPrompt")}{" "}
              <Link
                to="/calculators"
                search={{ tab: "mortgage" }}
                className="inline-flex items-center gap-1 font-medium underline underline-offset-4 hover:text-primary"
              >
                {t("eligibility.detailed.paymentsLink")}
                <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
              </Link>
            </p>

            <div className="space-y-4 border-t pt-6">
              <Button onClick={handleExport} variant="outline">
                {t("common.exportResults")}
              </Button>

              <div className="flex flex-col gap-2 sm:flex-row">
                <Input
                  aria-label={t("eligibility.detailed.nameLabel")}
                  placeholder={t("eligibility.detailed.namePlaceholder")}
                  value={saveName}
                  onChange={(e) => setSaveName(e.target.value)}
                  className="sm:flex-1"
                />
                <Button
                  variant="outline"
                  onClick={handleSave}
                  disabled={saveAssessment.isPending}
                >
                  {saveAssessment.isPending
                    ? t("common.saving")
                    : t("eligibility.detailed.saveButton")}
                </Button>
              </div>

              {/* Only while the inputs still match what was saved */}
              {saved && saved.inputs === inputs && (
                <ShareLinkControl
                  key={saved.id}
                  kind="financing"
                  recordId={saved.id}
                  shareId={saved.shareId}
                />
              )}
            </div>
          </>
        ) : (
          <CalculatorEmptyState>
            {t("eligibility.detailed.empty")}
          </CalculatorEmptyState>
        )}
      </div>

      {savedAssessments && savedAssessments.data.length > 0 && (
        <SavedAssessments
          assessments={savedAssessments.data}
          onDelete={handleDelete}
          isDeleting={deleteAssessment.isPending}
        />
      )}
    </div>
  )
}

// ***************************************************************************
//                              Export
// ***************************************************************************

export { DetailedAssessment }
