/** Buyer Pass (#312): one product, one-time payment, 12 months of access. */
export const BUYER_PASS = {
  name: "Buyer Pass",
  price: "€89",
  priceDetail: "one-time · 12 months access",
  durationMonths: 12,
  features: [
    "Unlimited property evaluations and saved properties",
    "Red flags with questions to ask the seller",
    "Import listings from pasted text or exposé PDF",
    "German exposé request email",
    "Personal buying journey and viewing checklist",
    "PDF export of every evaluation",
  ],
  reassurance: "No subscription. Nothing renews automatically.",
} as const
