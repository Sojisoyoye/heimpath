import { Quote } from "lucide-react"
import { CONTACT_EMAIL } from "@/common/constants"
import { type ITestimonial, testimonials } from "@/data/testimonials"
import { AnimateIn } from "./AnimateIn"

/******************************************************************************
                              Types
******************************************************************************/

interface ITestimonialCardProps {
  testimonial: ITestimonial
}

/******************************************************************************
                              Constants
******************************************************************************/

const MAX_DISPLAYED = 3

/******************************************************************************
                              Components
******************************************************************************/

/** Single verified testimonial card. */
function TestimonialCard(props: Readonly<ITestimonialCardProps>) {
  const { quote, name, country, city, feature, month } = props.testimonial

  return (
    <div className="flex flex-col rounded-xl border bg-card p-6 shadow-sm">
      <Quote className="mb-4 h-6 w-6 shrink-0 text-primary/40" />
      <p className="flex-1 text-sm leading-relaxed text-card-foreground">
        &ldquo;{quote}&rdquo;
      </p>
      <div className="mt-5 flex items-center justify-between border-t pt-4">
        <div>
          <p className="text-sm font-medium">
            {country} {name}
          </p>
          <p className="text-xs text-muted-foreground">
            {city} · {feature}
          </p>
        </div>
        <p className="text-xs text-muted-foreground">{month}</p>
      </div>
    </div>
  )
}

/** Testimonials grid — renders only verified, consented user quotes. */
function TestimonialsSection() {
  if (testimonials.length === 0) return null

  const display = testimonials.slice(0, MAX_DISPLAYED)
  const plural = testimonials.length > 1 ? "s" : ""

  return (
    <section className="py-20 md:py-28" id="testimonials">
      <div className="mx-auto max-w-7xl px-4 md:px-6">
        <AnimateIn>
          <div className="mx-auto mb-12 max-w-2xl text-center">
            <h2 className="text-3xl font-extrabold tracking-tight text-balance md:text-5xl">
              What Expats Say About HeimPath
            </h2>
            <p className="mt-4 text-lg text-muted-foreground">
              {testimonials.length} verified user{plural} sharing real outcomes.
            </p>
          </div>
        </AnimateIn>

        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {display.map((t, i) => (
            <AnimateIn key={`${t.name}-${t.month}`} delayMs={i * 80}>
              <TestimonialCard testimonial={t} />
            </AnimateIn>
          ))}
        </div>

        <AnimateIn>
          <p className="mt-10 text-center text-sm">
            Used HeimPath?{" "}
            <a
              href={`mailto:${CONTACT_EMAIL}?subject=HeimPath%20Testimonial`}
              className="font-medium text-primary underline-offset-4 hover:underline"
            >
              Share your story →
            </a>
          </p>
        </AnimateIn>
      </div>
    </section>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { TestimonialsSection }
