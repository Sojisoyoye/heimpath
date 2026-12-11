/**
 * Translation resources, bundled so the first render (and the build-time
 * prerender) never waits for a download. English is the source; every other
 * language must have the same keys (a test checks).
 *
 * Add a namespace by creating locales/<lang>/<ns>.json for every language and
 * listing it here.
 */

import type { Locale } from "./locales"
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

export const DEFAULT_NS = "common"

export const resources = {
  en: {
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
  },
  de: {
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
  },
} as const satisfies Record<Locale, Record<string, unknown>>

export type Resources = (typeof resources)["en"]
