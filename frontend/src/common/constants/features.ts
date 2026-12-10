/**
 * Build-time feature flags.
 *
 * The MVP launches focused on property evaluation. Most sections below are
 * hidden by default and can be revealed one at a time by setting the matching
 * `VITE_FEATURE_*_ENABLED=true` env var at build time (Vercel / .env).
 * The two SEO guides default to on and can be hidden with `=false`.
 *
 * Hidden sections keep their code and routes; navigation, CTAs and marketing
 * copy are removed and direct URLs redirect to the dashboard.
 */

const isEnabled = (value: string | undefined, defaultOn = false): boolean =>
  value === undefined || value === "" ? defaultOn : value === "true"

export const FEATURES = {
  rentalJourney: isEnabled(import.meta.env.VITE_FEATURE_RENTAL_JOURNEY_ENABLED),
  portfolio: isEnabled(import.meta.env.VITE_FEATURE_PORTFOLIO_ENABLED),
  professionals: isEnabled(import.meta.env.VITE_FEATURE_PROFESSIONALS_ENABLED),
  contractExplainer: isEnabled(
    import.meta.env.VITE_FEATURE_CONTRACT_EXPLAINER_ENABLED,
  ),
  documents: isEnabled(import.meta.env.VITE_FEATURE_DOCUMENTS_ENABLED),
  // Calculators beyond the MVP five (costs, evaluation, eligibility, mortgage,
  // rent). Hidden tabs fall back to the /calculators hub.
  advancedCalculators: isEnabled(
    import.meta.env.VITE_FEATURE_ADVANCED_CALCULATORS_ENABLED,
  ),
  // SEO content pages: visible by default, can be switched off (task #306).
  mortgageGuide: isEnabled(
    import.meta.env.VITE_FEATURE_MORTGAGE_GUIDE_ENABLED,
    true,
  ),
  bankAccountGuide: isEnabled(
    import.meta.env.VITE_FEATURE_BANK_ACCOUNT_GUIDE_ENABLED,
    true,
  ),
  // Affiliate partner cards in calculator results (task #314). Each partner
  // also has to be listed in VITE_PARTNERS_ENABLED.
  partnerCtas: isEnabled(import.meta.env.VITE_FEATURE_PARTNER_CTAS),
  // Language switcher for the German version (task #323). Off until the v1
  // German translations ship, so nobody sees German formats in English copy.
  germanLanguage: isEnabled(import.meta.env.VITE_FEATURE_GERMAN_ENABLED),
} as const

export type FeatureKey = keyof typeof FEATURES

/** Route prefixes owned by each flagged section. */
const FEATURE_PATHS: ReadonlyArray<[string, FeatureKey]> = [
  ["/portfolio", "portfolio"],
  ["/professionals", "professionals"],
  ["/contract-explainer", "contractExplainer"],
  ["/documents", "documents"],
  ["/mortgage-guide", "mortgageGuide"],
  ["/bank-account-guide", "bankAccountGuide"],
]

/** True unless the path belongs to a section that is switched off. */
export function isPathEnabled(path: string): boolean {
  const match = FEATURE_PATHS.find(
    ([prefix]) => path === prefix || path.startsWith(`${prefix}/`),
  )
  return match ? FEATURES[match[1]] : true
}
