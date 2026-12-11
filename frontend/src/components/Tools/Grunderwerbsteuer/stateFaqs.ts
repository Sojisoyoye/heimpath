/**
 * FAQ, wording and structured-data builders for the state Grunderwerbsteuer
 * pages. Copy lives in the `tools` namespace; numbers and dates follow the
 * active language (English keeps "€400,000", "5.5%", "1 July 2025").
 */

import {
  cheapnessRank,
  type ITransferTaxState,
  MAX_TRANSFER_TAX_RATE,
  MIN_TRANSFER_TAX_RATE,
  TRANSFER_TAX_STATES,
  transferTaxFor,
} from "@/common/constants/grunderwerbsteuer"
import { formatMoney } from "@/common/utils/formatters"
import { getDateLocale, getLocale, i18next } from "@/i18n"
import type { Resources } from "@/i18n/resources"

/******************************************************************************
                              Types
******************************************************************************/

interface IFaq {
  question: string
  answer: string
}

type StateCode = keyof Resources["tools"]["states"]

/******************************************************************************
                              Constants
******************************************************************************/

const EXAMPLE_PRICE = 400_000
const EXAMPLE_PRICES = [250_000, 400_000, 600_000] as const
/** Purchases below this price are exempt from transfer tax. */
const EXEMPTION_LIMIT = 2_500

/******************************************************************************
                              Functions
******************************************************************************/

const euro = new Intl.NumberFormat("en-GB", {
  style: "currency",
  currency: "EUR",
  maximumFractionDigits: 0,
})

const germanRate = new Intl.NumberFormat("de-DE", {
  style: "percent",
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
})

function isEnglish(): boolean {
  return getLocale() === "en"
}

function formatEuro(amount: number): string {
  return isEnglish() ? euro.format(amount) : formatMoney(amount)
}

/** A rate in percent with one decimal: "5.5%", "5,5 %". */
function formatRate(rate: number): string {
  return isEnglish() ? `${rate.toFixed(1)}%` : germanRate.format(rate / 100)
}

/** "1 July 2025" / "1. Juli 2025" from an ISO date. */
function formatSince(iso: string): string {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString(
    isEnglish() ? "en-GB" : getDateLocale(),
    {
      day: "numeric",
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    },
  )
}

/** The state's name for tables and links: "Bavaria" / "Bayern". */
function stateLabel(state: ITransferTaxState): string {
  return isEnglish() ? state.nameEn : state.name
}

/** The state's name inside a sentence ("das Saarland" in German). */
function stateInSentence(state: ITransferTaxState): string {
  return i18next.t(`tools:states.${state.code as StateCode}.name`)
}

/** "in Bavaria" / "im Saarland". */
function inState(state: ITransferTaxState): string {
  return i18next.t(`tools:states.${state.code as StateCode}.in`)
}

/** One or two sentences unique to the state, used in the intro. */
function stateHighlight(state: ITransferTaxState): string {
  return i18next.t(`tools:states.${state.code as StateCode}.highlight`)
}

/**
 * The other states with the highest rate: "Brandenburg, Saarland" in
 * English, "in Brandenburg und im Saarland" in German.
 */
function highestRatePeers(state: ITransferTaxState): string {
  const peers = TRANSFER_TAX_STATES.filter(
    (s) => s.rate === MAX_TRANSFER_TAX_RATE && s.code !== state.code,
  )
  if (isEnglish()) return peers.map((s) => s.nameEn).join(", ")
  const phrases = peers.map(inState)
  const last = phrases.pop()
  return phrases.length > 0 ? `${phrases.join(", ")} und ${last}` : `${last}`
}

function comparisonSentence(state: ITransferTaxState): string {
  const names = { state: stateInSentence(state), inState: inState(state) }
  const rate = formatRate(state.rate)
  if (state.rate === MIN_TRANSFER_TAX_RATE) {
    return i18next.t("tools:transferTax.faq.compare.lowest", { ...names, rate })
  }
  if (state.rate === MAX_TRANSFER_TAX_RATE) {
    return i18next.t("tools:transferTax.faq.compare.highest", {
      ...names,
      rate,
      peers: highestRatePeers(state),
    })
  }
  const cheaper = cheapnessRank(state.rate) - 1
  const same = TRANSFER_TAX_STATES.filter(
    (s) => s.rate === state.rate && s.code !== state.code,
  ).length
  return i18next.t("tools:transferTax.faq.compare.middle", {
    ...names,
    cheaper: i18next.t("tools:transferTax.faq.compare.cheaper", {
      count: cheaper,
    }),
    same:
      same > 0
        ? i18next.t("tools:transferTax.faq.compare.same", { count: same })
        : "",
    min: formatRate(MIN_TRANSFER_TAX_RATE),
    max: formatRate(MAX_TRANSFER_TAX_RATE),
  })
}

function rateHistorySentence(state: ITransferTaxState): string {
  if (!state.since || state.previousRate === null) {
    return i18next.t("tools:transferTax.faq.history.unchanged", {
      rate: formatRate(state.rate),
    })
  }
  const values = {
    state: stateInSentence(state),
    from: formatRate(state.previousRate),
    to: formatRate(state.rate),
    date: formatSince(state.since),
  }
  return state.rate > state.previousRate
    ? i18next.t("tools:transferTax.faq.history.raised", values)
    : i18next.t("tools:transferTax.faq.history.cut", values)
}

function buildStateFaqs(state: ITransferTaxState): IFaq[] {
  const names = {
    state: stateInSentence(state),
    inState: inState(state),
    germanName: state.name,
  }

  return [
    {
      question: i18next.t("tools:transferTax.faq.amount.question", names),
      answer: i18next.t("tools:transferTax.faq.amount.answer", {
        ...names,
        rate: formatRate(state.rate),
        price: formatEuro(EXAMPLE_PRICE),
        tax: formatEuro(transferTaxFor(EXAMPLE_PRICE, state.rate)),
        history: rateHistorySentence(state),
      }),
    },
    {
      question: i18next.t("tools:transferTax.faq.payment.question"),
      answer: i18next.t("tools:transferTax.faq.payment.answer"),
    },
    {
      question: i18next.t("tools:transferTax.faq.reduce.question"),
      answer: i18next.t("tools:transferTax.faq.reduce.answer"),
    },
    {
      question: i18next.t("tools:transferTax.faq.exemption.question"),
      answer: i18next.t("tools:transferTax.faq.exemption.answer", {
        ...names,
        limit: formatEuro(EXEMPTION_LIMIT),
      }),
    },
    {
      question: i18next.t("tools:transferTax.faq.compare.question", names),
      answer: comparisonSentence(state),
    },
  ]
}

function buildFaqJsonLd(faqs: IFaq[]) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((f) => ({
      "@type": "Question",
      name: f.question,
      acceptedAnswer: { "@type": "Answer", text: f.answer },
    })),
  }
}

/******************************************************************************
                              Export
******************************************************************************/

export type { IFaq }
export {
  EXAMPLE_PRICE,
  EXAMPLE_PRICES,
  formatEuro,
  formatRate,
  formatSince,
  stateLabel,
  stateInSentence,
  inState,
  stateHighlight,
  buildStateFaqs,
  buildFaqJsonLd,
}
