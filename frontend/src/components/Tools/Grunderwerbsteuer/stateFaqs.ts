/**
 * FAQ and structured-data builders for the state Grunderwerbsteuer pages.
 */

import {
  cheapnessRank,
  type ITransferTaxState,
  MAX_TRANSFER_TAX_RATE,
  MIN_TRANSFER_TAX_RATE,
  TRANSFER_TAX_STATES,
  transferTaxFor,
} from "@/common/constants/grunderwerbsteuer"
import { SITE_URL } from "@/common/seo"

/******************************************************************************
                              Types
******************************************************************************/

interface IFaq {
  question: string
  answer: string
}

/******************************************************************************
                              Constants
******************************************************************************/

const EXAMPLE_PRICE = 400_000
const EXAMPLE_PRICES = [250_000, 400_000, 600_000] as const

/******************************************************************************
                              Functions
******************************************************************************/

const euro = new Intl.NumberFormat("en-GB", {
  style: "currency",
  currency: "EUR",
  maximumFractionDigits: 0,
})

function formatEuro(amount: number): string {
  return euro.format(amount)
}

function formatRate(rate: number): string {
  return `${rate.toFixed(1)}%`
}

/** "1 July 2025" from an ISO date. */
function formatSince(iso: string): string {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  })
}

function comparisonSentence(state: ITransferTaxState): string {
  if (state.rate === MIN_TRANSFER_TAX_RATE) {
    return `${state.nameEn} has the lowest rate in Germany.`
  }
  if (state.rate === MAX_TRANSFER_TAX_RATE) {
    const peers = TRANSFER_TAX_STATES.filter(
      (s) => s.rate === MAX_TRANSFER_TAX_RATE && s.code !== state.code,
    ).map((s) => s.nameEn)
    return `${state.nameEn} shares the highest rate in Germany with ${peers.join(", ")}.`
  }
  const cheaper = cheapnessRank(state.rate) - 1
  const same = TRANSFER_TAX_STATES.filter(
    (s) => s.rate === state.rate && s.code !== state.code,
  ).length
  const cheaperText =
    cheaper === 1
      ? "Only 1 state charges less"
      : `${cheaper} states charge less`
  const sameText = same > 0 ? `, and ${same} others charge the same` : ""
  return `${cheaperText} than ${state.nameEn}${sameText}. Rates range from ${formatRate(MIN_TRANSFER_TAX_RATE)} in Bavaria to ${formatRate(MAX_TRANSFER_TAX_RATE)}.`
}

function rateHistorySentence(state: ITransferTaxState): string {
  if (!state.since || state.previousRate === null) {
    return `The rate has stayed at ${formatRate(state.rate)} since states were allowed to set their own rates in 2006.`
  }
  const direction = state.rate > state.previousRate ? "raised" : "cut"
  return `${state.nameEn} ${direction} the rate from ${formatRate(state.previousRate)} to ${formatRate(state.rate)} on ${formatSince(state.since)}.`
}

function buildStateFaqs(state: ITransferTaxState): IFaq[] {
  const exampleTax = formatEuro(transferTaxFor(EXAMPLE_PRICE, state.rate))

  return [
    {
      question: `How much is Grunderwerbsteuer in ${state.nameEn}?`,
      answer: `The rate in ${state.nameEn} (${state.name}) is ${formatRate(state.rate)} of the purchase price. On a ${formatEuro(EXAMPLE_PRICE)} property that is ${exampleTax}. ${rateHistorySentence(state)}`,
    },
    {
      question: "When and how do I pay the transfer tax?",
      answer:
        "After the purchase contract is notarised, the notary reports the sale to the tax office (Finanzamt), which sends you a tax assessment. Payment is usually due within one month. Only once it is paid does the tax office issue the clearance certificate (Unbedenklichkeitsbescheinigung) that lets the land registry record you as the owner.",
    },
    {
      question: "Can I reduce the Grunderwerbsteuer legally?",
      answer:
        "The tax is charged on the price of the property itself. Movable items such as a fitted kitchen or furniture can be listed separately in the contract at a realistic value, and that part is not taxed. The values must be plausible; the tax office can challenge inflated amounts.",
    },
    {
      question: "Is there a first-time buyer exemption?",
      answer: `No. As of 2026 there is no first-time buyer exemption in ${state.nameEn} or anywhere else in Germany. Purchases between spouses or registered partners and from parents to children are exempt, as are purchases below €2,500.`,
    },
    {
      question: `How does ${state.nameEn} compare with other states?`,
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

function buildBreadcrumbJsonLd(items: { name: string; path: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: item.name,
      item: `${SITE_URL}${item.path}`,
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
  buildStateFaqs,
  buildFaqJsonLd,
  buildBreadcrumbJsonLd,
}
