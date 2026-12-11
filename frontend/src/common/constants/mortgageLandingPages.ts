/**
 * Long-tail mortgage landing pages (#319).
 *
 * Static content so the pages prerender without the backend. Figures are
 * deliberately given as ranges: lender criteria differ and change often.
 * Update MORTGAGE_PAGES_REVIEWED whenever the content is reviewed.
 *
 * The German text (task #323) lives in mortgageLandingPages.de.json, keyed
 * by slug. Keep it in step with the English text here.
 */

import type { Locale } from "@/i18n/locales"
import { getLocale } from "@/i18n/locales"
import germanPages from "./mortgageLandingPages.de.json"

/******************************************************************************
                              Types
******************************************************************************/

interface ILandingSection {
  heading: string
  paragraphs?: string[]
  bullets?: string[]
}

interface ILandingFaq {
  question: string
  answer: string
}

interface IMortgageLandingPage {
  slug: string
  title: string
  metaTitle: string
  metaDescription: string
  intro: string
  keyPoints: string[]
  sections: ILandingSection[]
  faqs: ILandingFaq[]
}

/** The parts of a page that are text, per language. */
type IMortgageLandingText = Omit<IMortgageLandingPage, "slug">

/******************************************************************************
                              Constants
******************************************************************************/

const TRANSLATIONS: Partial<
  Record<Locale, Record<string, IMortgageLandingText>>
> = { de: germanPages }

const MORTGAGE_PAGES_REVIEWED = "2026-12-10"

const MORTGAGE_LANDING_PAGES: readonly IMortgageLandingPage[] = [
  {
    slug: "eu-blue-card",
    title: "Getting a German mortgage with an EU Blue Card",
    metaTitle:
      "German Mortgage for EU Blue Card Holders (2026 Guide) - HeimPath",
    metaDescription:
      "Can you get a mortgage in Germany with an EU Blue Card? What banks check, how much deposit you need, documents, and how permanent residence changes your options.",
    intro:
      "Yes, German banks do lend to EU Blue Card holders. Lenders look less at the permit itself than at your income, how secure your job is, how long you have been in Germany and how much of your own money you bring. Some banks are stricter with temporary permits, so comparing lenders makes a real difference.",
    keyPoints: [
      "Plan to pay the buying costs (roughly 5.5–12% of the price) from savings.",
      "Bringing 10–20% of the price on top gets you noticeably better rates.",
      "Banks usually want you past your probation period with a permanent contract.",
      "Permanent residence after 21–27 months on a Blue Card widens your choice of banks.",
    ],
    sections: [
      {
        heading: "What German banks check",
        bullets: [
          "Residence permit: how long your Blue Card is still valid and whether it has been renewed before. Requirements differ between banks.",
          "Employment: a permanent contract (unbefristet) and, usually, a completed probation period (Probezeit, usually six months).",
          "Time in Germany: some banks want 6–12 months of German payslips; a few lend from the start if the contract and salary are strong.",
          "Income and existing debts: banks calculate how much of your net income goes on the loan and living costs.",
          "Credit history (SCHUFA): new arrivals often have a thin file. Open a German bank account and keep it in good order early.",
          "Deposit (Eigenkapital): the more you bring, the lower the risk for the bank and the better your rate.",
        ],
      },
      {
        heading: "How much deposit you need",
        paragraphs: [
          "Buying costs are transfer tax (3.5–6.5% depending on the state), notary and land registry (about 2%) and, if there is an agent, up to 3.57%. Banks generally expect you to pay these from your own money.",
          "On top of that, a deposit of 10–20% of the purchase price gets you clearly better conditions. Some banks finance up to 100% of the price for strong profiles (high, secure income and a clean SCHUFA), but fewer do so for temporary permits, and the rate is higher.",
        ],
      },
      {
        heading: "Permanent residence changes the picture",
        paragraphs: [
          "With an EU Blue Card you can apply for a settlement permit (Niederlassungserlaubnis) after 27 months of qualified employment, or after 21 months with German at B1 level. Once you have it, banks treat you much like a German resident and more lenders are open to you.",
          "If you are close to that point, it can be worth waiting, or at least comparing offers before and after.",
        ],
      },
      {
        heading: "Documents to prepare",
        bullets: [
          "Passport and EU Blue Card",
          "Employment contract and confirmation that probation has ended",
          "Last three to six payslips and, if available, your latest German tax assessment",
          "Bank statements showing your savings and regular income",
          "SCHUFA report (free copy via the SCHUFA website)",
          "Property documents: exposé, floor plan, land register extract, and for apartments the declaration of division and recent owners' meeting minutes",
        ],
      },
      {
        heading: "Common pitfalls",
        bullets: [
          "Applying during probation: banks usually decline or wait.",
          "Bonuses, overtime and foreign income often count only partly, or not at all.",
          "Moving abroad later: selling during the fixed-rate period usually triggers a prepayment penalty (Vorfälligkeitsentschädigung).",
          "Applying to several banks yourself can leave several credit enquiries on your SCHUFA file; a broker who compares lenders with one enquiry avoids this.",
        ],
      },
    ],
    faqs: [
      {
        question: "Can I get a mortgage during my probation period?",
        answer:
          "It is rare. Banks usually wait until probation has ended. A few lend earlier when the employer is established, the salary is high and the deposit is large.",
      },
      {
        question: "How long must my Blue Card still be valid?",
        answer:
          "There is no single rule. Some banks want a minimum remaining validity, others accept a history of renewals or a permanent contract instead. A larger deposit can make up for a shorter remaining term.",
      },
      {
        question: "Do I need to speak German to get a mortgage?",
        answer:
          "No. Several banks and brokers work in English. At the notary appointment you must understand the contract, so the notary may require an interpreter if your German is not good enough.",
      },
      {
        question: "Does my partner's income count?",
        answer:
          "Income earned in Germany usually counts if your partner is a co-borrower. Foreign income is often counted only partly, or not at all.",
      },
      {
        question: "Can I buy an apartment to let with a Blue Card?",
        answer:
          "Yes, but banks usually ask for more of your own money for an investment property than for a home you live in.",
      },
    ],
  },
  {
    slug: "110-percent-financing",
    title: "110% financing in Germany: buying without savings",
    metaTitle:
      "110% Mortgage Financing in Germany for Expats (2026) - HeimPath",
    metaDescription:
      "What 110% financing means in Germany, who qualifies, how much more it costs than a standard mortgage, the risks, and alternatives for expats with little savings.",
    intro:
      "With 110% financing the bank lends the full purchase price plus the buying costs, so you bring no savings at all. Some German banks offer it to borrowers with high, secure incomes, but you pay a clear interest surcharge and carry more risk if prices fall or you need to sell early.",
    keyPoints: [
      "100% covers the purchase price; 110% also covers transfer tax, notary and agent.",
      "Expect roughly 0.7–1.5 percentage points more interest than a loan with a 40% deposit.",
      "Only some banks offer it, mostly for owner-occupiers with a permanent job and clean SCHUFA.",
      "If you sell within the first years you may owe more than the property is worth.",
    ],
    sections: [
      {
        heading: "100% vs 110% financing",
        paragraphs: [
          "On a €400,000 apartment, buying costs are roughly €22,000 to €48,000, depending on the state and whether an agent is involved. A 100% loan is €400,000 and you pay the buying costs yourself. A 110% loan is about €440,000 and also covers the buying costs.",
        ],
      },
      {
        heading: "Who qualifies",
        bullets: [
          "A high, secure income: a permanent contract past probation, or a long track record if self-employed.",
          "A clean credit history; negative SCHUFA entries usually mean an immediate no.",
          "A property the bank values highly, usually one you will live in yourself.",
          "For non-EU citizens, banks are more cautious; permanent residence helps a lot.",
        ],
      },
      {
        heading: "What it costs",
        paragraphs: [
          "Banks price loans by how much of the property's value they lend. Compared with a loan where you bring 40% of the price, a 110% loan typically costs about 0.7 to 1.5 percentage points more a year, for the whole fixed-rate period.",
          "On a €440,000 loan, a surcharge of 1 percentage point is about €4,400 of extra interest in the first year alone. Use the mortgage calculator to compare monthly payments at different rates.",
        ],
      },
      {
        heading: "The risks",
        bullets: [
          "Negative equity: the buying costs are gone the day you buy, so the loan is larger than the property's value from the start.",
          "Selling early, for example if you leave Germany, can leave you with debt after the sale plus a prepayment penalty.",
          "Refinancing after the fixed-rate period is harder if you have repaid little.",
          "Higher monthly payments leave less room for repairs, special levies or income changes.",
        ],
      },
      {
        heading: "Alternatives",
        bullets: [
          "Save the buying costs first and finance 100% of the price; the rate is noticeably better.",
          "Look at states with lower transfer tax, or apartments sold without an agent.",
          "Choose a cheaper property so the loan stays at or below 90% of the value.",
          "Wait for permanent residence if you are close; more banks will lend on better terms.",
        ],
      },
    ],
    faqs: [
      {
        question: "Is 110% financing possible for non-EU citizens?",
        answer:
          "It is possible but less common. Banks look for a strong income, a permanent contract and ideally permanent residence. A broker who knows which lenders do this saves time.",
      },
      {
        question: "What is the difference between 100% and 110% financing?",
        answer:
          "100% financing covers the purchase price only, so you pay the buying costs yourself. 110% financing also covers the buying costs, so you need no savings for the purchase.",
      },
      {
        question: "How much more expensive is 110% financing?",
        answer:
          "Typically about 0.7 to 1.5 percentage points more interest than a loan with a large deposit, depending on the bank and your profile.",
      },
      {
        question: "Can I cover the buying costs with a personal loan instead?",
        answer:
          "It is usually a bad idea. Personal loans are expensive, the bank sees them in your credit check, and they reduce how much you can borrow for the mortgage.",
      },
      {
        question: "Is 110% financing risky?",
        answer:
          "Yes. Your debt is higher than the property's value at the start, so selling within the first years, or a fall in prices, can leave you owing money after the sale.",
      },
    ],
  },
]

/******************************************************************************
                              Functions
******************************************************************************/

function getMortgageLandingPage(
  slug: string,
): IMortgageLandingPage | undefined {
  return MORTGAGE_LANDING_PAGES.find((p) => p.slug === slug)
}

/** The page with its text in `locale` (English when there is none). */
function localizeMortgageLandingPage(
  page: IMortgageLandingPage,
  locale: Locale = getLocale(),
): IMortgageLandingPage {
  const text = TRANSLATIONS[locale]?.[page.slug]
  return text ? { ...text, slug: page.slug } : page
}

/******************************************************************************
                              Export
******************************************************************************/

export type { IMortgageLandingPage, ILandingSection, ILandingFaq }
export {
  MORTGAGE_LANDING_PAGES,
  MORTGAGE_PAGES_REVIEWED,
  getMortgageLandingPage,
  localizeMortgageLandingPage,
}
