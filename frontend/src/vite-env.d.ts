/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_URL: string
  readonly VITE_SENTRY_DSN?: string
  readonly VITE_VAT_MODE?: "inclusive" | "kleinunternehmer"
  readonly VITE_FEATURE_RENTAL_JOURNEY_ENABLED?: string
  readonly VITE_FEATURE_PORTFOLIO_ENABLED?: string
  readonly VITE_FEATURE_PROFESSIONALS_ENABLED?: string
  readonly VITE_FEATURE_CONTRACT_EXPLAINER_ENABLED?: string
  readonly VITE_FEATURE_DOCUMENTS_ENABLED?: string
  readonly VITE_FEATURE_ADVANCED_CALCULATORS_ENABLED?: string
  readonly VITE_FEATURE_MORTGAGE_GUIDE_ENABLED?: string
  readonly VITE_FEATURE_BANK_ACCOUNT_GUIDE_ENABLED?: string
  // Affiliate partner cards (task #314): module flag and comma-separated ids
  readonly VITE_FEATURE_PARTNER_CTAS?: string
  readonly VITE_PARTNERS_ENABLED?: string
  // Language switcher for the German version (task #323)
  readonly VITE_FEATURE_GERMAN_ENABLED?: string
  // Umami analytics (task #313); analytics is off unless both ID and URL are set
  readonly VITE_UMAMI_WEBSITE_ID?: string
  readonly VITE_UMAMI_SCRIPT_URL?: string
  readonly VITE_UMAMI_DOMAINS?: string
  // Cloudflare Turnstile site key for the signup bot check (public)
  readonly VITE_TURNSTILE_SITE_KEY?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
