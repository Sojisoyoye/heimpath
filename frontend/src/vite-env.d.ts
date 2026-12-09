/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_URL: string
  readonly VITE_SENTRY_DSN?: string
  readonly VITE_FEATURE_RENTAL_JOURNEY_ENABLED?: string
  readonly VITE_FEATURE_PORTFOLIO_ENABLED?: string
  readonly VITE_FEATURE_PROFESSIONALS_ENABLED?: string
  readonly VITE_FEATURE_CONTRACT_EXPLAINER_ENABLED?: string
  readonly VITE_FEATURE_DOCUMENTS_ENABLED?: string
  readonly VITE_FEATURE_ADVANCED_CALCULATORS_ENABLED?: string
  readonly VITE_FEATURE_MORTGAGE_GUIDE_ENABLED?: string
  readonly VITE_FEATURE_BANK_ACCOUNT_GUIDE_ENABLED?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
