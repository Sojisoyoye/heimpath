/**
 * Professional network directory models
 */

export type ProfessionalType =
  | "lawyer"
  | "notary"
  | "tax_advisor"
  | "mortgage_broker"
  | "real_estate_agent"

export type ServiceType = "buying" | "selling" | "rental" | "tax" | "legal"

export const SERVICE_TYPE_LABELS: Record<ServiceType, string> = {
  buying: "Buying",
  selling: "Selling",
  rental: "Rental",
  tax: "Tax",
  legal: "Legal",
}

/**
 * A user-written text in the reader's language (task #323): the
 * professional's own German bio, or a machine translation
 * (isMachineTranslated). `original` is the text as written.
 */
export interface LocalizedText {
  text: string
  original: string
  isMachineTranslated: boolean
}

export interface Professional {
  id: string
  name: string
  type: ProfessionalType
  city: string
  /** ISO 639-1 codes ("de", "en"); see common/utils/languageNames. */
  languages: string[]
  description?: string
  descriptionDe?: string
  descriptionLocalized?: LocalizedText
  email?: string
  phone?: string
  website?: string
  isVerified: boolean
  averageRating: number
  reviewCount: number
  recommendationRate?: number
  reviewHighlights?: {
    topServices: string[]
    avgResponseTime: number | null
  }
  clickCount: number
  createdAt: string
}

export interface SavedProfessional {
  id: string
  professionalId: string
  createdAt: string
}

export interface ContactInquiryCreate {
  senderName: string
  senderEmail: string
  message: string
}

export interface ContactInquiry {
  id: string
  professionalId: string
  senderName: string
  senderEmail: string
  status: "pending" | "sent" | "failed"
  sentAt: string | null
  createdAt: string
}

export interface ProfessionalReview {
  id: string
  professionalId: string
  rating: number
  comment?: string
  commentLocalized?: LocalizedText
  serviceUsed?: ServiceType
  languageUsed?: string
  wouldRecommend?: boolean
  responseTimeRating?: number
  createdAt: string
}

export interface ProfessionalFilterOptions {
  cities: string[]
  languages: string[]
}

export interface ProfessionalDetail extends Professional {
  reviews: ProfessionalReview[]
}

export interface ProfessionalFilter {
  type?: ProfessionalType
  city?: string
  language?: string
  minRating?: number
  sortBy?: string
  page?: number
  pageSize?: number
}

export const PROFESSIONAL_TYPE_LABELS: Record<ProfessionalType, string> = {
  lawyer: "Lawyer",
  notary: "Notary",
  tax_advisor: "Tax Advisor",
  mortgage_broker: "Mortgage Broker",
  real_estate_agent: "Real Estate Agent",
}

// Admin create/update
export interface ProfessionalCreate {
  name: string
  type: ProfessionalType
  city: string
  languages: string[]
  description?: string
  descriptionDe?: string
  email?: string
  phone?: string
  website?: string
  isVerified?: boolean
}

export type ProfessionalUpdate = Partial<ProfessionalCreate>
