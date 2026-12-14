/**
 * English translation catalogues, loaded on demand via dynamic import() from
 * resources.ts so German visitors do not download English JSON up front.
 */

import enAdvancedCalculators from "./locales/en/advancedCalculators.json"
import enAuth from "./locales/en/auth.json"
import enCalculators from "./locales/en/calculators.json"
import enCommon from "./locales/en/common.json"
import enContract from "./locales/en/contract.json"
import enDashboard from "./locales/en/dashboard.json"
import enDisclaimer from "./locales/en/disclaimer.json"
import enDocuments from "./locales/en/documents.json"
import enErrors from "./locales/en/errors.json"
import enEvaluate from "./locales/en/evaluate.json"
import enGuides from "./locales/en/guides.json"
import enLanding from "./locales/en/landing.json"
import enLearn from "./locales/en/learn.json"
import enLegal from "./locales/en/legal.json"
import enNotifications from "./locales/en/notifications.json"
import enOwnership from "./locales/en/ownership.json"
import enPlan from "./locales/en/plan.json"
import enPortfolio from "./locales/en/portfolio.json"
import enPricing from "./locales/en/pricing.json"
import enProfessionals from "./locales/en/professionals.json"
import enSettings from "./locales/en/settings.json"
import enShell from "./locales/en/shell.json"
import enStepGuides from "./locales/en/stepGuides.json"
import enStepTools from "./locales/en/stepTools.json"
import enTaxGuide from "./locales/en/taxGuide.json"
import enTools from "./locales/en/tools.json"
import enViewing from "./locales/en/viewing.json"

export const enResources = {
  advancedCalculators: enAdvancedCalculators,
  calculators: enCalculators,
  auth: enAuth,
  common: enCommon,
  contract: enContract,
  dashboard: enDashboard,
  disclaimer: enDisclaimer,
  documents: enDocuments,
  errors: enErrors,
  evaluate: enEvaluate,
  guides: enGuides,
  landing: enLanding,
  learn: enLearn,
  legal: enLegal,
  notifications: enNotifications,
  ownership: enOwnership,
  plan: enPlan,
  portfolio: enPortfolio,
  pricing: enPricing,
  professionals: enProfessionals,
  settings: enSettings,
  shell: enShell,
  stepGuides: enStepGuides,
  stepTools: enStepTools,
  taxGuide: enTaxGuide,
  tools: enTools,
  viewing: enViewing,
} as const

export type Resources = typeof enResources
