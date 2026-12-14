/**
 * German translation catalogues, loaded on demand via dynamic import() from
 * resources.ts so English visitors do not download German JSON.
 */

import deAdvancedCalculators from "./locales/de/advancedCalculators.json"
import deAuth from "./locales/de/auth.json"
import deCalculators from "./locales/de/calculators.json"
import deCommon from "./locales/de/common.json"
import deContract from "./locales/de/contract.json"
import deDashboard from "./locales/de/dashboard.json"
import deDisclaimer from "./locales/de/disclaimer.json"
import deDocuments from "./locales/de/documents.json"
import deErrors from "./locales/de/errors.json"
import deEvaluate from "./locales/de/evaluate.json"
import deGuides from "./locales/de/guides.json"
import deLanding from "./locales/de/landing.json"
import deLearn from "./locales/de/learn.json"
import deLegal from "./locales/de/legal.json"
import deNotifications from "./locales/de/notifications.json"
import deOwnership from "./locales/de/ownership.json"
import dePlan from "./locales/de/plan.json"
import dePortfolio from "./locales/de/portfolio.json"
import dePricing from "./locales/de/pricing.json"
import deProfessionals from "./locales/de/professionals.json"
import deSettings from "./locales/de/settings.json"
import deShell from "./locales/de/shell.json"
import deStepGuides from "./locales/de/stepGuides.json"
import deStepTools from "./locales/de/stepTools.json"
import deTaxGuide from "./locales/de/taxGuide.json"
import deTools from "./locales/de/tools.json"
import deViewing from "./locales/de/viewing.json"

export const deResources = {
  advancedCalculators: deAdvancedCalculators,
  calculators: deCalculators,
  auth: deAuth,
  common: deCommon,
  contract: deContract,
  dashboard: deDashboard,
  disclaimer: deDisclaimer,
  documents: deDocuments,
  errors: deErrors,
  evaluate: deEvaluate,
  guides: deGuides,
  landing: deLanding,
  learn: deLearn,
  legal: deLegal,
  notifications: deNotifications,
  ownership: deOwnership,
  plan: dePlan,
  portfolio: dePortfolio,
  pricing: dePricing,
  professionals: deProfessionals,
  settings: deSettings,
  shell: deShell,
  stepGuides: deStepGuides,
  stepTools: deStepTools,
  taxGuide: deTaxGuide,
  tools: deTools,
  viewing: deViewing,
} as const
