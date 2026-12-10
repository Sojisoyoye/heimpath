import { Link } from "@tanstack/react-router"
import { Quote } from "lucide-react"

import { type ITestimonial, testimonials } from "@/data/testimonials"
import { usePublicTestimonials } from "@/hooks/queries/useBetaProgramQueries"
import { AnimateIn } from "./AnimateIn"

/******************************************************************************
                              Types
******************************************************************************/

/** What a card shows, from the static list or an approved submission. */
interface IDisplayTestimonial {
  key: string
  quote: string
  name: string
  details: string
  aside?: string
}

interface ITestimonialCardProps {
  testimonial: IDisplayTestimonial
}

/******************************************************************************
                              Constants
******************************************************************************/

const MAX_DISPLAYED = 3

/******************************************************************************
                              Components
******************************************************************************/

function fromStatic(t: ITestimonial): IDisplayTestimonial {
  return {
    key: `${t.name}-${t.month}`,
    quote: t.quote,
    name: `${t.country} ${t.name}`,
    details: `${t.city} · ${t.feature}`,
    aside: t.month,
  }
}

/** Single verified testimonial card. */
function TestimonialCard(props: Readonly<ITestimonialCardProps>) {
  const { quote, name, details, aside } = props.testimonial

  return (
    <div className="flex flex-col rounded-xl border bg-card p-6 shadow-sm">
      <Quote className="mb-4 h-6 w-6 shrink-0 text-primary/40" />
      <p className="flex-1 text-sm leading-relaxed text-card-foreground">
        &ldquo;{quote}&rdquo;
      </p>
      <div className="mt-5 flex items-center justify-between border-t pt-4">
        <div>
          <p className="text-sm font-medium">{name}</p>
          {details && (
            <p className="text-xs text-muted-foreground">{details}</p>
          )}
        </div>
        {aside && <p className="text-xs text-muted-foreground">{aside}</p>}
      </div>
    </div>
  )
}

/**
 * Testimonials grid: renders only verified, consented user quotes, from
 * approved in-app submissions (#320) and the static list.
 */
function TestimonialsSection() {
  const { data } = usePublicTestimonials()
  const all: IDisplayTestimonial[] = [
    ...(data?.data ?? []).map((t) => ({
      key: t.id,
      quote: t.quote,
      name: t.display_name,
      details: [t.city, t.country].filter(Boolean).join(", "),
    })),
    ...testimonials.map(fromStatic),
  ]
  if (all.length === 0) return null

  const display = all.slice(0, MAX_DISPLAYED)
  const plural = all.length > 1 ? "s" : ""

  return (
    <section className="py-20 md:py-28" id="testimonials">
      <div className="mx-auto max-w-7xl px-4 md:px-6">
        <AnimateIn>
          <div className="mx-auto mb-12 max-w-2xl text-center">
            <h2 className="text-3xl font-extrabold tracking-tight text-balance md:text-5xl">
              What Expats Say About HeimPath
            </h2>
            <p className="mt-4 text-lg text-muted-foreground">
              {all.length} verified user{plural} sharing real outcomes.
            </p>
          </div>
        </AnimateIn>

        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {display.map((t, i) => (
            <AnimateIn key={t.key} delayMs={i * 80}>
              <TestimonialCard testimonial={t} />
            </AnimateIn>
          ))}
        </div>

        <AnimateIn>
          <p className="mt-10 text-center text-sm">
            Used HeimPath?{" "}
            <Link
              to="/settings"
              search={{ tab: "plan" }}
              className="font-medium text-primary underline-offset-4 hover:underline"
            >
              Share your story →
            </Link>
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
