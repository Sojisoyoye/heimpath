/**
 * The HeimPath Pass: one one-time purchase (task #312).
 *
 * The backend catalog (GET /subscriptions/passes, backend/app/core/passes.py)
 * is the source of truth. This mirror lets prerendered pages (SEO) show the
 * pass before the API answers; pages swap in the live data once loaded.
 * Price and duration come from marketing.json (`pass`), the one place the
 * frontend keeps them; a backend test checks them against the settings.
 */

import type { PassResponse, UserPublic } from "@/client"
import { PASS_DURATION_MONTHS, PASS_PRICE_EUR } from "./marketing"

/**
 * VAT wording shown next to every price, chosen by VITE_VAT_MODE (same values
 * as the backend VAT_MODE; TODO(founder): decide at launch). Keep the texts in
 * sync with VAT_NOTES in backend/app/core/passes.py (a backend test checks).
 * Pages prefer the API's `vat_note`; this is the prerender fallback.
 */
const VAT_NOTES = {
  inclusive: "incl. VAT",
  kleinunternehmer: "no VAT is charged under §19 UStG (small business)",
} as const

type VatMode = keyof typeof VAT_NOTES

const VAT_MODE: VatMode =
  import.meta.env.VITE_VAT_MODE === "kleinunternehmer"
    ? "kleinunternehmer"
    : "inclusive"

const VAT_NOTE: string = VAT_NOTES[VAT_MODE]

const PASS_FALLBACK: PassResponse = {
  code: "buyer",
  name: "HeimPath Pass",
  tagline: "Full evaluations and a buying plan for your whole purchase.",
  price_eur_cents: PASS_PRICE_EUR * 100,
  duration_months: PASS_DURATION_MONTHS,
  lifetime: false,
  tier: "premium",
  // Only what the pass unlocks (UWG §5): free tools are listed separately.
  features: [
    "Full evaluation: multi-year model, all red flags, PDF and exposé email",
    "Save and share evaluations",
    "AI listing import",
    "Personalised buying journey and checklists",
    `${PASS_DURATION_MONTHS} months of access, no auto-renewal`,
  ],
  available: false,
  vat_note: VAT_NOTE,
}

/**
 * Exact wording of the checkout consent box (BGB §356(4), §357a(2)).
 * Keep in sync with IMMEDIATE_START_CONSENT_TEXT in backend/app/core/passes.py.
 * TODO(legal-review): confirm before launch.
 */
const IMMEDIATE_START_CONSENT_TEXT =
  "I want my HeimPath Pass to start immediately. If I withdraw within 14 days, I'll pay a pro-rata amount for the time used."

const EUR = new Intl.NumberFormat("en-IE", {
  style: "currency",
  currency: "EUR",
  maximumFractionDigits: 0,
})

/** "€89" from 8900 cents. */
function formatPassPrice(cents: number): string {
  return EUR.format(cents / 100)
}

/** "12 months of access" or "lifetime access". */
function formatPassDuration(months: number | null | undefined): string {
  if (!months) return "lifetime access"
  return months === 1 ? "1 month of access" : `${months} months of access`
}

/** "for 12 months" or "for lifetime access". */
function formatPassTerm(months: number | null | undefined): string {
  if (!months) return "for lifetime access"
  return months === 1 ? "for 1 month" : `for ${months} months`
}

/**
 * Every price mention (task #312): "€89 for 12 months, incl. VAT where
 * applicable". Never a bare "paid once".
 */
function formatPassOffer(
  pass: Pick<PassResponse, "price_eur_cents" | "duration_months"> & {
    vat_note?: string
  },
): string {
  return `${formatPassPrice(pass.price_eur_cents)} ${formatPassTerm(pass.duration_months)}, ${pass.vat_note ?? VAT_NOTE}`
}

/** True for active pass holders, legacy subscribers and admins. */
function hasPaidAccess(user: UserPublic | null | undefined): boolean {
  if (!user) return false
  if (user.is_superuser) return true
  return (user.subscription_tier ?? "free") !== "free"
}

export {
  formatPassDuration,
  formatPassOffer,
  formatPassPrice,
  formatPassTerm,
  IMMEDIATE_START_CONSENT_TEXT,
  hasPaidAccess,
  PASS_FALLBACK,
  VAT_NOTE,
  VAT_NOTES,
}
