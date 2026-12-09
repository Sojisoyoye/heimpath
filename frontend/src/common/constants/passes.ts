/**
 * The HeimPath Pass: one one-time purchase (task #312).
 *
 * The backend catalog (GET /subscriptions/passes, backend/app/core/passes.py)
 * is the source of truth. This mirror lets prerendered pages (SEO) show the
 * pass before the API answers; pages swap in the live data once loaded.
 * Keep the two in sync when the price or duration changes.
 */

import type { PassResponse, UserPublic } from "@/client"

const PASS_FALLBACK: PassResponse = {
  code: "buyer",
  name: "HeimPath Pass",
  tagline: "Everything in the app, for your whole purchase.",
  price_eur_cents: 8900,
  duration_months: 12,
  lifetime: false,
  tier: "premium",
  // Only what the pass unlocks (UWG §5): free tools are listed separately.
  features: [
    "Evaluate any listing in the app: cashflow, red flags, exposé email",
    "Save every evaluation you make",
    "AI listing import from pasted text or an exposé PDF",
    "Personalised buying journey and checklists",
    "12 months of access, pay once",
  ],
  available: false,
}

/**
 * VAT wording shown next to every price.
 * TODO(founder): if HeimPath uses the §19 UStG small-business exemption
 * (Kleinunternehmerregelung), replace with "No VAT charged under §19 UStG".
 */
const VAT_NOTE = "incl. VAT where applicable"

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

/** True for active pass holders, legacy subscribers and admins. */
function hasPaidAccess(user: UserPublic | null | undefined): boolean {
  if (!user) return false
  if (user.is_superuser) return true
  return (user.subscription_tier ?? "free") !== "free"
}

export {
  formatPassDuration,
  formatPassPrice,
  hasPaidAccess,
  PASS_FALLBACK,
  VAT_NOTE,
}
