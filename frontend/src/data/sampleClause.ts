/**
 * Static sample used on the landing page to preview the contract explainer.
 * Typical wording of a Gewährleistungsausschluss (exclusion of warranty for
 * defects) found in most German resale Kaufverträge. No user data.
 */

export interface ISampleClause {
  title: string
  reference: string
  german: string
  english: string
  riskSummary: string
  riskPoints: string[]
}

export const sampleClause: ISampleClause = {
  title: "Exclusion of warranty for defects (Gewährleistungsausschluss)",
  reference: "§ 7 Sachmängel",
  german:
    "Der Verkäufer verkauft das Kaufobjekt im gegenwärtigen, gebrauchten Zustand, wie es steht und liegt. Alle Ansprüche und Rechte des Käufers wegen Sachmängeln des Grundstücks, des Gebäudes und etwaiger mitverkaufter beweglicher Sachen sind ausgeschlossen. Dies gilt nicht bei Vorsatz oder Arglist. Der Verkäufer erklärt, dass ihm verborgene Mängel nicht bekannt sind.",
  english:
    "The seller sells the property in its current, used condition, as it stands. All claims and rights of the buyer relating to physical defects of the land, the building and any movable items sold with it are excluded. This does not apply in cases of intent or fraudulent concealment. The seller declares that they are not aware of any hidden defects.",
  riskSummary:
    "Once you sign, you generally cannot claim against the seller for defects you discover later — such as damp, roof damage or faulty wiring — unless you can prove the seller knew and hid them.",
  riskPoints: [
    "Proving the seller knew about a defect (Arglist) is difficult in practice.",
    "Have the property inspected by a Baugutachter before the notary appointment.",
    "Ask the seller to declare in writing all defects they know of — a false declaration helps prove Arglist later.",
    "Negotiate the price based on the inspection report before you sign.",
  ],
}
