/**
 * The HeimPath Pass wording in the active language (task #323).
 *
 * English output is exactly the passes.ts helpers' wording. The pass name,
 * tagline, features and VAT note come from the API in English; in German the
 * known texts are swapped for their translation and anything unknown is shown
 * as sent, so a new backend feature is never hidden.
 */

import i18next from "i18next"

import type { PassResponse } from "@/client"
import { formatPassPrice, VAT_NOTE, VAT_NOTES } from "@/common/constants/passes"
import enPricing from "@/i18n/locales/en/pricing.json"

type FeatureKey = keyof typeof enPricing.card.features

/******************************************************************************
                              Constants
******************************************************************************/

/** English feature text → translation key (fixed texts only). */
const FEATURE_KEYS = new Map<string, FeatureKey>(
  (Object.entries(enPricing.card.features) as [FeatureKey, string][])
    .filter(([, text]) => !text.includes("{{"))
    .map(([key, text]) => [text, key]),
)

/** "12 months of access, no auto-renewal" as the backend writes it. */
const ACCESS_FEATURE = /^(\d+) months? of access, no auto-renewal$/

/******************************************************************************
                              Functions
******************************************************************************/

function isEnglish(): boolean {
  return !i18next.language || i18next.language === "en"
}

/** The VAT note in the active language; an unknown note is kept as sent. */
function passVatNote(note: string = VAT_NOTE): string {
  if (note === VAT_NOTES.inclusive) {
    return i18next.t("landing:hero.vat.inclusive")
  }
  if (note === VAT_NOTES.kleinunternehmer) {
    return i18next.t("landing:hero.vat.kleinunternehmer")
  }
  return note
}

/** "for 12 months" / "für 12 Monate", or lifetime access. */
function passTerm(months: number | null | undefined): string {
  return months
    ? i18next.t("pricing:offer.term", { count: months })
    : i18next.t("pricing:offer.termLifetime")
}

/** "12 months of access" / "12 Monate Zugang", or lifetime access. */
function passDuration(months: number | null | undefined): string {
  return months
    ? i18next.t("pricing:offer.duration", { count: months })
    : i18next.t("pricing:offer.durationLifetime")
}

/** Every price mention: "€89 for 12 months, incl. VAT" / "89 € für 12 Monate, inkl. MwSt.". */
function passOffer(
  pass: Pick<PassResponse, "price_eur_cents" | "duration_months"> & {
    vat_note?: string | null
  },
): string {
  return i18next.t("pricing:offer.full", {
    price: formatPassPrice(pass.price_eur_cents),
    term: passTerm(pass.duration_months),
    vat: passVatNote(pass.vat_note ?? VAT_NOTE),
  })
}

/**
 * "Launch price for the first 100 buyers, then €89. 12 left." while the
 * launch offer is active, else null. Deliberately no struck-through regular
 * price and no "save"/"discount" wording: the regular price has not been
 * charged before, so a reduction claim would mislead (PAngV §11, UWG §5).
 */
function passLaunchNote(
  pass: Pick<PassResponse, "launch_offer">,
): string | null {
  const offer = pass.launch_offer
  if (!offer?.active) return null
  return i18next.t("pricing:card.launchOffer", {
    limit: offer.limit,
    regular: formatPassPrice(offer.regular_price_eur_cents),
    remaining: offer.remaining,
  })
}

/** A pass feature from the API in the active language. */
function passFeature(feature: string): string {
  if (isEnglish()) return feature
  const key = FEATURE_KEYS.get(feature)
  if (key) return i18next.t(`pricing:card.features.${key}`)
  const access = ACCESS_FEATURE.exec(feature)
  if (access) {
    return i18next.t("pricing:card.features.access", {
      count: Number(access[1]),
    })
  }
  return feature
}

/** The pass tagline from the API in the active language. */
function passTagline(tagline: string): string {
  return !isEnglish() && tagline === enPricing.card.tagline
    ? i18next.t("pricing:card.tagline")
    : tagline
}

export {
  passDuration,
  passFeature,
  passLaunchNote,
  passOffer,
  passTagline,
  passTerm,
  passVatNote,
}
