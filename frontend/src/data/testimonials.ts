/**
 * Testimonial data — add entries here only when a real user has given
 * written consent to publish their quote and name. Never add illustrative
 * or invented testimonials (misleading-claims risk under UWG).
 */

export interface ITestimonial {
  quote: string
  name: string
  country: string
  city: string
  feature: string
  month: string
  isReal: boolean
}

export const testimonials: ITestimonial[] = []
