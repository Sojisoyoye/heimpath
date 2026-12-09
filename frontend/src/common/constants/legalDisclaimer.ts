/**
 * Legal disclaimer copy (RDG / StBerG)
 *
 * German law restricts legal advice (Rechtsdienstleistungsgesetz, RDG) and tax
 * advice (Steuerberatungsgesetz, StBerG) to licensed professionals. Every
 * surface that explains contracts, laws or tax figures must show this copy.
 * Single source of truth — do not inline disclaimer text elsewhere.
 */

/******************************************************************************
                              Types
******************************************************************************/

export type LegalDisclaimerVariant = "legal" | "tax" | "combined"

export type LegalDisclaimerLocale = "en" | "de"

interface ILegalDisclaimerCopy {
  title: string
  body: string
}

/******************************************************************************
                              Constants
******************************************************************************/

export const LEGAL_DISCLAIMER_COPY: Record<
  LegalDisclaimerLocale,
  Record<LegalDisclaimerVariant, ILegalDisclaimerCopy>
> = {
  en: {
    legal: {
      title: "General information, not legal advice",
      body: "HeimPath provides general educational information only. It does not constitute legal advice within the meaning of the German Legal Services Act (RDG) and does not replace a Notar or Rechtsanwalt. Always have contracts and legal questions reviewed by a qualified professional.",
    },
    tax: {
      title: "Estimates only, not tax advice",
      body: "Figures are estimates for general educational purposes only. They do not constitute tax advice within the meaning of the German Tax Advisory Act (StBerG) and do not replace a Steuerberater. Consult a qualified tax advisor for your individual situation.",
    },
    combined: {
      title: "General information, not legal or tax advice",
      body: "HeimPath provides general educational information only. It does not constitute legal advice (RDG) or tax advice (StBerG) and does not replace a Notar, Rechtsanwalt or Steuerberater. Figures are estimates. Consult a qualified professional for your individual situation.",
    },
  },
  de: {
    legal: {
      title: "Allgemeine Information, keine Rechtsberatung",
      body: "HeimPath stellt ausschließlich allgemeine Informationen zu Bildungszwecken bereit. Dies ist keine Rechtsdienstleistung im Sinne des Rechtsdienstleistungsgesetzes (RDG) und ersetzt keinen Notar oder Rechtsanwalt. Lassen Sie Verträge und Rechtsfragen stets von einer qualifizierten Fachperson prüfen.",
    },
    tax: {
      title: "Nur Schätzwerte, keine Steuerberatung",
      body: "Alle Werte sind unverbindliche Schätzungen zu allgemeinen Informationszwecken. Dies ist keine Steuerberatung im Sinne des Steuerberatungsgesetzes (StBerG) und ersetzt keinen Steuerberater. Wenden Sie sich für Ihre individuelle Situation an eine qualifizierte Fachperson.",
    },
    combined: {
      title: "Allgemeine Information, keine Rechts- oder Steuerberatung",
      body: "HeimPath stellt ausschließlich allgemeine Informationen zu Bildungszwecken bereit. Dies ist weder Rechtsberatung (RDG) noch Steuerberatung (StBerG) und ersetzt keinen Notar, Rechtsanwalt oder Steuerberater. Alle Werte sind Schätzungen.",
    },
  },
}

/** One-line disclaimer used in generated PDF footers. */
export const PDF_DISCLAIMER_TEXT =
  "General information only, not legal (RDG) or tax (StBerG) advice. Does not replace a Notar, Rechtsanwalt or Steuerberater. Figures are estimates."
