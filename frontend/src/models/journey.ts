/**
 * Journey domain models
 * TypeScript interfaces for property buying journeys
 * Note: Uses snake_case to match backend API response
 */

export type JourneyType = "buying" | "rental"

export type JourneyPhase =
  | "research"
  | "preparation"
  | "buying"
  | "closing"
  | "ownership"
  | "rental_setup"
  | "rental_search"
  | "rental_application"
  | "rental_contract"
  | "rental_move_in"

export type StepStatus = "not_started" | "in_progress" | "completed" | "skipped"

export type PropertyType =
  | "apartment"
  | "house"
  | "multi_family"
  | "commercial"
  | "land"

export type FinancingType = "cash" | "mortgage" | "mixed"

export type ResidencyStatus =
  | "german_citizen"
  | "eu_citizen"
  | "non_eu_resident"
  | "non_resident"

export type TaskCategory = "action" | "resource" | "warning"

export interface JourneyTask {
  id: string
  order: number
  title: string
  description?: string
  is_required: boolean
  is_completed: boolean
  completed_at?: string
  resource_url?: string
  resource_type?: string
  task_category: TaskCategory
}

export interface JourneyStep {
  id: string
  step_number: number
  phase: JourneyPhase
  title: string
  description?: string
  status: StepStatus
  estimated_duration_days?: number
  started_at?: string
  completed_at?: string
  content_key?: string
  related_laws?: string
  estimated_costs?: Record<string, string>
  /** True when this step was conditionally generated from the user's questionnaire answers. */
  is_personalised: boolean
  tasks: JourneyTask[]
}

export interface JourneyPublic {
  id: string
  journey_type?: JourneyType
  /** Template version: 1 legacy, 2 phased, 3 seven-step quick plan. */
  journey_version?: number
  title: string
  current_phase: JourneyPhase
  current_step_number: number
  property_type?: PropertyType
  property_location?: string
  financing_type?: FinancingType
  property_use?: "live_in" | "rent_out"
  is_first_time_buyer: boolean
  has_german_residency: boolean
  budget_euros?: number
  target_purchase_date?: string
  property_goals?: PropertyGoals
  market_insights?: MarketInsightsData
  started_at?: string
  completed_at?: string
  is_active: boolean
  created_at: string
  steps: JourneyStep[]
  progress_percentage: number
  completed_steps: number
  total_steps: number
}

/** Frontend wizard state for creating a journey */
export interface JourneyWizardData {
  propertyType: PropertyType
  targetState: string
  financingType: FinancingType
  budgetMin?: number
  budgetMax?: number
  residencyStatus: ResidencyStatus
  targetDate?: string
}

/** Backend-compatible questionnaire answers */
export interface QuestionnaireAnswers {
  journey_type?: JourneyType
  property_type?: PropertyType
  property_location?: string | null
  /** City or neighbourhood within the state. */
  preferred_area?: string | null
  financing_type?: FinancingType
  is_first_time_buyer?: boolean
  has_german_residency?: boolean | null
  budget_euros?: number
  budget_min_euros?: number
  target_purchase_date?: string
  property_use?: "live_in" | "rent_out"
}

/** Backend-compatible journey creation request */
export interface JourneyCreate {
  title?: string
  questionnaire: QuestionnaireAnswers
}

export interface JourneyProgress {
  journey_id: string
  total_steps: number
  completed_steps: number
  current_step_number: number
  current_phase: JourneyPhase
  progress_percentage: number
  estimated_days_remaining?: number
  phases: Record<string, { total: number; completed: number }>
}

export interface JourneyStepUpdate {
  status?: StepStatus
}

export interface JourneyTaskUpdate {
  is_completed: boolean
}

export interface NextStepRecommendation {
  has_next: boolean
  step?: JourneyStep
  message?: string
}

/** Computed market insights stored after Step 1 completion */
export interface MarketInsightsData {
  state_code: string
  state_name: string
  avg_price_per_sqm: number
  price_range_min: number
  price_range_max: number
  agent_fee_percent: number
  trend: "rising" | "stable" | "falling"
  hotspots: string[]
  transfer_tax_rate: number
  property_type: string
  type_multiplier: number
  adjusted_avg_price_per_sqm: number
  adjusted_min_price_per_sqm: number
  adjusted_max_price_per_sqm: number
  estimated_size_sqm?: number
  preferred_area?: string
  generated_at: string
}

/** Property goals from Step 1 */
export interface PropertyGoals {
  preferred_property_type?: string
  budget_min_euros?: number
  budget_max_euros?: number
  min_rooms?: number
  min_bathrooms?: number
  preferred_floor?: string
  has_elevator_required?: boolean
  features?: string[]
  min_size_sqm?: number
  max_size_sqm?: number
  additional_notes?: string
  property_use?: "live_in" | "rent_out"
  preferred_area?: string
  is_completed?: boolean
}

/** Property goals update request */
export interface PropertyGoalsUpdate {
  preferred_property_type?: string
  budget_min_euros?: number
  budget_max_euros?: number
  min_rooms?: number
  min_bathrooms?: number
  preferred_floor?: string
  has_elevator_required?: boolean
  features?: string[]
  min_size_sqm?: number
  max_size_sqm?: number
  additional_notes?: string
  property_use?: "live_in" | "rent_out"
  preferred_area?: string
  is_completed?: boolean
}

/** First journey version with the seven-step quick plan. */
export const QUICK_PLAN_JOURNEY_VERSION = 3

/** True for journeys that use the seven-step quick plan (v3+). */
export function isQuickPlanJourney(
  journey: Pick<JourneyPublic, "journey_version">,
): boolean {
  return (journey.journey_version ?? 1) >= QUICK_PLAN_JOURNEY_VERSION
}
