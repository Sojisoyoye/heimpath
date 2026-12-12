/**
 * Centralized API path definitions
 * All API endpoints should be defined here for consistency
 */

const API_V1 = "/api/v1"

export const PATHS = {
  // Authentication
  AUTH: {
    LOGIN: `${API_V1}/login/access-token`,
    REGISTER: `${API_V1}/auth/register`,
    VERIFY_EMAIL: `${API_V1}/auth/verify-email`,
  },

  // Users
  USERS: {
    ME: `${API_V1}/users/me`,
    AVATAR: `${API_V1}/users/me/avatar`,
    EXPORT: `${API_V1}/users/me/export`,
    DETAIL: (id: string) => `${API_V1}/users/${id}`,
  },

  // Journeys
  JOURNEYS: {
    LIST: `${API_V1}/journeys/`,
    CREATE: `${API_V1}/journeys/`,
    DETAIL: (id: string) => `${API_V1}/journeys/${id}`,
    PROGRESS: (id: string) => `${API_V1}/journeys/${id}/progress`,
    NEXT_STEP: (id: string) => `${API_V1}/journeys/${id}/next-step`,
    UPDATE_STEP: (journeyId: string, stepId: string) =>
      `${API_V1}/journeys/${journeyId}/steps/${stepId}`,
    UPDATE_TASK: (journeyId: string, stepId: string, taskId: string) =>
      `${API_V1}/journeys/${journeyId}/steps/${stepId}/tasks/${taskId}`,
    PROPERTY_GOALS: (journeyId: string) =>
      `${API_V1}/journeys/${journeyId}/property-goals`,
  },

  // Legal Knowledge Base
  LAWS: {
    LIST: `${API_V1}/laws/`,
    SEARCH: `${API_V1}/laws/search`,
    DETAIL: (id: string) => `${API_V1}/laws/${id}`,
    CATEGORIES: `${API_V1}/laws/categories`,
    BOOKMARK: (id: string) => `${API_V1}/laws/${id}/bookmark`,
    BOOKMARKS: `${API_V1}/laws/bookmarks`,
    BY_JOURNEY_STEP: (stepKey: string) =>
      `${API_V1}/laws/by-journey-step/${stepKey}`,
    CREATE: `${API_V1}/laws/`,
    UPDATE: (id: string) => `${API_V1}/laws/${id}`,
    DELETE: (id: string) => `${API_V1}/laws/${id}`,
  },

  // Glossary
  GLOSSARY: {
    LIST: `${API_V1}/glossary/`,
    SEARCH: `${API_V1}/glossary/search`,
    CATEGORIES: `${API_V1}/glossary/categories`,
    DETAIL: (slug: string) => `${API_V1}/glossary/${slug}`,
    CREATE: `${API_V1}/glossary/`,
    UPDATE: (slug: string) => `${API_V1}/glossary/${slug}`,
    DELETE: (slug: string) => `${API_V1}/glossary/${slug}`,
  },

  // Subscriptions
  SUBSCRIPTIONS: {
    CURRENT: `${API_V1}/subscriptions/current`,
    PASSES: `${API_V1}/subscriptions/passes`,
    PASS_CHECKOUT: `${API_V1}/subscriptions/passes/checkout`,
    PORTAL: `${API_V1}/subscriptions/portal`,
  },

  // Calculators
  CALCULATORS: {
    HIDDEN_COSTS: `${API_V1}/calculators/hidden-costs`,
    HIDDEN_COSTS_DETAIL: (id: string) =>
      `${API_V1}/calculators/hidden-costs/${id}`,
    HIDDEN_COSTS_SHARE: (shareId: string) =>
      `${API_V1}/calculators/hidden-costs/share/${encodeURIComponent(shareId)}`,
    HIDDEN_COSTS_COMPARE: `${API_V1}/calculators/hidden-costs/compare`,
    STATE_RATES: `${API_V1}/calculators/state-rates`,
    ROI: `${API_V1}/calculators/roi`,
    ROI_DETAIL: (id: string) => `${API_V1}/calculators/roi/${id}`,
    ROI_COMPARE: `${API_V1}/calculators/roi/compare`,
    PROPERTY_EVALUATIONS_CALCULATE: `${API_V1}/calculators/property-evaluations/calculate`,
    PROPERTY_EVALUATIONS_IMPORT_TEXT: `${API_V1}/calculators/property-evaluations/import/text`,
    PROPERTY_EVALUATIONS_IMPORT_PDF: `${API_V1}/calculators/property-evaluations/import/pdf`,
    PROPERTY_EVALUATIONS: `${API_V1}/calculators/property-evaluations`,
    PROPERTY_EVALUATIONS_DETAIL: (id: string) =>
      `${API_V1}/calculators/property-evaluations/${id}`,
    PROPERTY_EVALUATIONS_SHARE: (shareId: string) =>
      `${API_V1}/calculators/property-evaluations/share/${encodeURIComponent(shareId)}`,
    PROPERTY_EVALUATIONS_STEP: (stepId: string) =>
      `${API_V1}/calculators/property-evaluations/step/${stepId}`,
    OWNERSHIP_COMPARISON_CALCULATE: `${API_V1}/calculators/ownership-comparison/calculate`,
    OWNERSHIP_COMPARISON: `${API_V1}/calculators/ownership-comparison`,
    OWNERSHIP_COMPARISON_DETAIL: (id: string) =>
      `${API_V1}/calculators/ownership-comparison/${id}`,
    OWNERSHIP_COMPARISON_SHARE: (shareId: string) =>
      `${API_V1}/calculators/ownership-comparison/share/${encodeURIComponent(shareId)}`,
    RENT_CEILING_CHECK: `${API_V1}/calculators/rent-ceiling/check`,
  },

  // Opt-in share links of saved calculations (POST creates, DELETE revokes)
  SHARE_LINKS: {
    "hidden-costs": (id: string) =>
      `${API_V1}/calculators/hidden-costs/${encodeURIComponent(id)}/share`,
    financing: (id: string) =>
      `${API_V1}/financing/eligibility/${encodeURIComponent(id)}/share`,
    ownership: (id: string) =>
      `${API_V1}/calculators/ownership-comparison/${encodeURIComponent(id)}/share`,
    evaluation: (id: string) =>
      `${API_V1}/calculators/property-evaluations/${encodeURIComponent(id)}/share`,
  },

  // Open Graph images of shared calculations (public, 404 once revoked)
  OG_IMAGES: {
    evaluation: (shareId: string) =>
      `${API_V1}/og/evaluation/${encodeURIComponent(shareId)}.png`,
    financing: (shareId: string) =>
      `${API_V1}/og/financing/${encodeURIComponent(shareId)}.png`,
    ownership: (shareId: string) =>
      `${API_V1}/og/ownership/${encodeURIComponent(shareId)}.png`,
  },

  // Financing
  FINANCING: {
    ELIGIBILITY: `${API_V1}/financing/eligibility`,
    ELIGIBILITY_DETAIL: (id: string) => `${API_V1}/financing/eligibility/${id}`,
    ELIGIBILITY_SHARE: (shareId: string) =>
      `${API_V1}/financing/eligibility/share/${encodeURIComponent(shareId)}`,
  },

  // Documents
  DOCUMENTS: {
    LIST: `${API_V1}/documents/`,
    UPLOAD: `${API_V1}/documents/upload`,
    USAGE: `${API_V1}/documents/usage`,
    BY_STEP: (stepId: string) => `${API_V1}/documents/by-step/${stepId}`,
    SHARED: (shareId: string) => `${API_V1}/documents/shared/${shareId}`,
    DETAIL: (id: string) => `${API_V1}/documents/${id}`,
    SHARE: (id: string) => `${API_V1}/documents/${id}/share`,
    DELETE: (id: string) => `${API_V1}/documents/${id}`,
    TRANSLATION: (id: string) => `${API_V1}/documents/${id}/translation`,
    STATUS: (id: string) => `${API_V1}/documents/${id}/status`,
    REANALYZE: (id: string) => `${API_V1}/documents/${id}/reanalyze`,
  },

  // Notifications
  NOTIFICATIONS: {
    LIST: `${API_V1}/notifications/`,
    MARK_ALL_READ: `${API_V1}/notifications/mark-all-read`,
    PREFERENCES: `${API_V1}/notifications/preferences`,
    READ: (id: string) => `${API_V1}/notifications/${id}/read`,
    DELETE: (id: string) => `${API_V1}/notifications/${id}`,
    UNSUBSCRIBE: `${API_V1}/notifications/unsubscribe`,
  },

  // Articles (Content Library)
  ARTICLES: {
    LIST: `${API_V1}/articles/`,
    SEARCH: `${API_V1}/articles/search`,
    DETAIL: (slug: string) => `${API_V1}/articles/${slug}`,
    CATEGORIES: `${API_V1}/articles/categories`,
    RATE: (slug: string) => `${API_V1}/articles/${slug}/rate`,
    CREATE: `${API_V1}/articles/`,
    UPDATE: (id: string) => `${API_V1}/articles/${id}`,
    DELETE: (id: string) => `${API_V1}/articles/${id}`,
  },

  // Professionals
  PROFESSIONALS: {
    LIST: `${API_V1}/professionals/`,
    DETAIL: (id: string) => `${API_V1}/professionals/${id}`,
    REVIEWS: (id: string) => `${API_V1}/professionals/${id}/reviews`,
    INQUIRIES: (id: string) => `${API_V1}/professionals/${id}/inquiries`,
    CLICK: (id: string) => `${API_V1}/professionals/${id}/click`,
    SAVE: (id: string) => `${API_V1}/professionals/${id}/save`,
    SAVED: `${API_V1}/professionals/saved`,
    CREATE: `${API_V1}/professionals/`,
    UPDATE: (id: string) => `${API_V1}/professionals/${id}`,
    DELETE: (id: string) => `${API_V1}/professionals/${id}`,
    VERIFY: (id: string) => `${API_V1}/professionals/${id}/verify`,
  },

  // Search
  SEARCH: {
    GLOBAL: `${API_V1}/search/`,
  },

  // Market Data
  MARKET: {
    RENT_ESTIMATE: `${API_V1}/market/rent-estimate`,
    AREAS: `${API_V1}/market/areas`,
    COMPARE: `${API_V1}/market/compare`,
  },

  // Dashboard
  DASHBOARD: {
    OVERVIEW: `${API_V1}/dashboard/`,
    ACTIVITY: `${API_V1}/dashboard/activity`,
    RECOMMENDATIONS: `${API_V1}/dashboard/recommendations`,
  },

  // Portfolio
  PORTFOLIO: {
    PROPERTIES: `${API_V1}/portfolio/properties`,
    PROPERTY_DETAIL: (id: string) => `${API_V1}/portfolio/properties/${id}`,
    TRANSACTIONS: (propertyId: string) =>
      `${API_V1}/portfolio/properties/${propertyId}/transactions`,
    DELETE_TRANSACTION: (id: string) =>
      `${API_V1}/portfolio/transactions/${id}`,
    COST_SUMMARY: (propertyId: string) =>
      `${API_V1}/portfolio/properties/${propertyId}/cost-summary`,
    TAX_SUMMARY: (propertyId: string) =>
      `${API_V1}/portfolio/properties/${propertyId}/tax-summary`,
    SUMMARY: `${API_V1}/portfolio/summary`,
    PERFORMANCE: `${API_V1}/portfolio/performance`,
    FROM_JOURNEY: (journeyId: string) =>
      `${API_V1}/portfolio/properties/from-journey/${journeyId}`,
    GENERATE_RECURRING: `${API_V1}/portfolio/generate-recurring`,
  },

  // Feedback
  FEEDBACK: {
    SUBMIT: `${API_V1}/feedback/`,
  },

  // Contract Explainer
  CONTRACTS: {
    ANALYZE: `${API_V1}/contracts/analyze`,
    ANALYZE_TEXT: `${API_V1}/contracts/analyze-text`,
    LIST: `${API_V1}/contracts/`,
    DETAIL: (id: string) => `${API_V1}/contracts/${id}`,
    SHARE: (id: string) => `${API_V1}/contracts/${id}/share`,
    REANALYZE: (id: string) => `${API_V1}/contracts/${id}/reanalyze`,
    SHARED: (shareId: string) => `${API_V1}/contracts/shared/${shareId}`,
  },

  // Property Viewings
  VIEWINGS: {
    LIST: `${API_V1}/viewings`,
    DETAIL: (id: string) => `${API_V1}/viewings/${id}`,
  },
} as const
