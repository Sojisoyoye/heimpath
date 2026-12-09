/**
 * Testimonial data — add entries here only when a real user has given
 * written consent to publish their quote and name. Never add illustrative
 * or invented testimonials (misleading-claims risk under UWG).
 * TestimonialsSection is not mounted on the landing page until this list has
 * real entries — re-add it to LandingPage.tsx when it does.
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
