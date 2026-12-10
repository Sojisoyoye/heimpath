/**
 * Affiliate partner cards in calculator results (task #314).
 *
 * A partner shows only when its id is listed in VITE_PARTNERS_ENABLED
 * (comma-separated) and the module flag VITE_FEATURE_PARTNER_CTAS is on.
 * List a partner only once a signed affiliate agreement exists.
 */

import { EUR_FORMATTER_0 } from "../utils/formatters"

/******************************************************************************
                              Types
******************************************************************************/

export type PartnerCategory = "mortgage" | "tax" | "inspection"

/** Calculators that can show a partner card (sent with clicks). */
export type PartnerCalculator =
  | "affordability"
  | "hidden_costs"
  | "mortgage_amortisation"
  | "mortgage_eligibility"
  | "property_evaluation"
  | "rent_vs_buy"

export interface IPartner {
  id: string
  name: string
  category: PartnerCategory
  url: string
  /** One factual sentence about what the partner does. */
  pitch: string
}

/******************************************************************************
                              Constants
******************************************************************************/

// A partner shows only once its id is in VITE_PARTNERS_ENABLED, which needs
// a signed affiliate agreement. Replace url with the tracking link from the
// agreement when enabling. backend/app/core/partners.py lists the same ids.
export const PARTNERS: readonly IPartner[] = [
  {
    id: "hypofriend",
    name: "Hypofriend",
    category: "mortgage",
    url: "https://hypofriend.de/en",
    pitch:
      "Online mortgage broker that compares offers from German banks, with advice in English.",
  },
  {
    id: "interhyp",
    name: "Interhyp",
    category: "mortgage",
    url: "https://www.interhyp.de",
    pitch:
      "Mortgage broker that compares offers from German banks and building societies.",
  },
  {
    id: "drklein",
    name: "Dr. Klein",
    category: "mortgage",
    url: "https://www.drklein.de",
    pitch:
      "Mortgage broker with local advisers across Germany who compare offers from German banks.",
  },
  {
    id: "loanlink",
    name: "LoanLink",
    category: "mortgage",
    url: "https://www.loanlink.de",
    pitch: "Mortgage broker that compares offers from German banks.",
  },
]

/** Partner ids switched on for this build. */
export function parseEnabledPartners(raw: string | undefined): Set<string> {
  return new Set(
    (raw ?? "")
      .split(",")
      .map((id) => id.trim().toLowerCase())
      .filter(Boolean),
  )
}

/******************************************************************************
                              Functions
******************************************************************************/

/**
 * The first enabled partner for a category, or undefined. Pure so tests can
 * call it; PartnerCta passes the build's flag and enabled list.
 */
export function partnerFor(
  category: PartnerCategory,
  enabled: Set<string>,
  moduleOn: boolean,
): IPartner | undefined {
  if (!moduleOn) return undefined
  return PARTNERS.find((p) => p.category === category && enabled.has(p.id))
}

/**
 * The outbound link with our UTM parameters. Parameters already in the
 * partner's tracking link (its affiliate id) are kept.
 */
export function buildPartnerUrl(
  partner: Pick<IPartner, "url">,
  calculator: PartnerCalculator,
): string {
  const url = new URL(partner.url)
  url.searchParams.set("utm_source", "heimpath")
  url.searchParams.set("utm_medium", "calculator")
  url.searchParams.set("utm_campaign", calculator)
  return url.toString()
}

/** The card heading, using the result where it helps. */
export function partnerHeading(
  category: PartnerCategory,
  amount?: number,
): string {
  const hasAmount =
    amount !== undefined && Number.isFinite(amount) && amount > 0
  switch (category) {
    case "mortgage":
      return hasAmount
        ? `See which banks would finance ${EUR_FORMATTER_0.format(amount)}`
        : "Compare mortgage offers from German banks"
    case "tax":
      return "Questions about tax on your purchase or rental income?"
    case "inspection":
      return "Have the building checked before you sign"
  }
}
