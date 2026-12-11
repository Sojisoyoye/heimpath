/**
 * Application constants
 */

import { TRANSFER_TAX_STATES } from "./grunderwerbsteuer"

export { DEFAULT_STATE_CODE } from "./grunderwerbsteuer"

// German states for property location selection. Rates come from the single
// Grunderwerbsteuer source (grunderwerbsteuer.ts / transferTaxStates.json).
export const GERMAN_STATES = TRANSFER_TAX_STATES.map(
  ({ code, name, rate }) => ({ code, name, transferTaxRate: rate }),
)

// Property types
export const PROPERTY_TYPES = [
  { value: "apartment", label: "Apartment (Eigentumswohnung)" },
  { value: "house", label: "House (Einfamilienhaus)" },
  { value: "multi_family", label: "Multi-family (Mehrfamilienhaus)" },
  { value: "commercial", label: "Commercial (Gewerbeimmobilie)" },
  { value: "land", label: "Land (Grundstück)" },
] as const

// Financing types
export const FINANCING_TYPES = [
  { value: "cash", label: "Cash purchase (Barkauf)" },
  { value: "mortgage", label: "Mortgage (Hypothek)" },
  { value: "mixed", label: "Mixed financing" },
] as const

// Residency status options
export const RESIDENCY_STATUS_OPTIONS = [
  { value: "german_citizen", label: "German citizen" },
  { value: "eu_citizen", label: "EU/EEA citizen" },
  { value: "non_eu_resident", label: "Non-EU resident in Germany" },
  { value: "non_resident", label: "Non-resident (living abroad)" },
] as const

// Journey phases
export const JOURNEY_PHASES = [
  { key: "research", label: "Research", order: 1 },
  { key: "preparation", label: "Preparation", order: 2 },
  { key: "buying", label: "Buying", order: 3 },
  { key: "closing", label: "Closing", order: 4 },
  { key: "ownership", label: "Ownership", order: 5 },
  { key: "rental_setup", label: "Rental Setup", order: 6 },
  { key: "rental_search", label: "Apartment Search", order: 7 },
  { key: "rental_application", label: "Application", order: 8 },
  { key: "rental_contract", label: "Lease Review", order: 9 },
  { key: "rental_move_in", label: "Move-In", order: 10 },
] as const

// Journey phase tags: one quiet style for every phase (calm palette, no
// colour per phase; docs/product/in-app-ux-redesign.md §4.3-4.4).
const PHASE_TAG = "border border-border bg-transparent text-muted-foreground"

export const PHASE_COLORS: Record<string, string> = {
  research: PHASE_TAG,
  preparation: PHASE_TAG,
  buying: PHASE_TAG,
  closing: PHASE_TAG,
  ownership: PHASE_TAG,
  rental_setup: PHASE_TAG,
  rental_search: PHASE_TAG,
  rental_application: PHASE_TAG,
  rental_contract: PHASE_TAG,
  rental_move_in: PHASE_TAG,
}

// Law categories
export const LAW_CATEGORIES = [
  { key: "buying_process", label: "Buying process", icon: "FileText" },
  { key: "costs_and_taxes", label: "Costs and taxes", icon: "Calculator" },
  { key: "rental_law", label: "Rental and landlord law", icon: "Home" },
  { key: "condominium", label: "Condominium ownership", icon: "Building" },
  { key: "agent_regulations", label: "Agent regulations", icon: "Users" },
] as const

// Cost calculation constants
export const COST_DEFAULTS = {
  NOTARY_FEE_PERCENT: 1.5,
  LAND_REGISTRY_FEE_PERCENT: 0.5,
  AGENT_COMMISSION_PERCENT: 3.57, // Buyer's share of a split commission (§§ 656c, 656d BGB)
  RENOVATION_ESTIMATE_PERCENT: 5.0, // Estimated renovation costs
} as const

// Journey type display labels — single source of truth used by card, summary, and selector
export const JOURNEY_TYPE_LABELS: Record<"buying" | "rental", string> = {
  buying: "Buy a property",
  rental: "Rent an apartment",
} as const

// Contact
export const CONTACT_EMAIL = "support@heimpath.com"

// Pagination defaults
export const PAGINATION = {
  DEFAULT_PAGE_SIZE: 20,
  MAX_PAGE_SIZE: 100,
} as const

export * from "./propertyEvaluation"
// Re-export property goals constants
export * from "./propertyGoals"
