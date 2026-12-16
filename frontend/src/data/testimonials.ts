/**
 * Testimonial data — add entries here only when a real user has given
 * written consent to publish their quote and name. Never add illustrative
 * or invented testimonials (misleading-claims risk under UWG).
 * TestimonialsSection is mounted on the landing page and shows these together
 * with beta submissions approved in Admin → Testimonials (the usual source).
 * It renders nothing while both are empty, so this list may stay empty.
 */

export interface ITestimonial {
  quote: string
  name: string
  country: string
  city: string
  feature: string
  month: string
}

export const testimonials: ITestimonial[] = []
