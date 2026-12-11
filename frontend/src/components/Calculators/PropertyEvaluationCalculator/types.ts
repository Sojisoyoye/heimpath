/**
 * Property Evaluation Calculator types
 * Component-specific props and re-exports of domain types
 */

export type {
  AnnualCashflowRow,
  EvaluationResults,
  FinancingInputs,
  OperatingCostsInputs,
  PropertyEvaluationState,
  PropertyInfoInputs,
  RedFlag,
  RentInputs,
} from "@/models/propertyEvaluation"

export interface PropertyEvaluationCalculatorProps {
  journeyId?: string
  journeyStepId?: string
  initialState?: string // German state code for transfer tax
  initialBudget?: number
  initialPurchasePrice?: number
  initialSquareMeters?: number
  initialMonthlyRent?: number // total cold rent per month — converted to rent-per-sqm internally
  propertyUse?: "live_in" | "rent_out"
  /** A saved evaluation to open on the result step (/evaluate?evaluation=). */
  evaluationId?: string
  /** 2 when the page already has an h1 (e.g. the calculators hub). */
  headingLevel?: 1 | 2
  /** Off when the page shows its own title above the inputs. */
  showInputsTitle?: boolean
  onStepChange?: (step: "inputs" | "result") => void
  /**
   * Try-before-buy demo: open the result for the sample listing. Nothing is
   * read from or written to the visitor's stored draft while it is shown.
   */
  sample?: boolean
  /** Leave the demo for the visitor's own apartment (shown with `sample`). */
  onLeaveSample?: () => void
  className?: string
}
