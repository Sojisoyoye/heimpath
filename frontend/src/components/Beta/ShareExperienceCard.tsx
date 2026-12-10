import { MessageSquareQuote } from "lucide-react"
import { type FormEvent, useState } from "react"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { LoadingButton } from "@/components/ui/loading-button"
import { Textarea } from "@/components/ui/textarea"
import {
  apiErrorMessage,
  usePublicTestimonials,
  useSubmitTestimonial,
} from "@/hooks/queries/useBetaProgramQueries"

/******************************************************************************
                              Constants
******************************************************************************/

const MIN_QUOTE = 20
const MAX_QUOTE = 600

/******************************************************************************
                              Components
******************************************************************************/

/** In-app testimonial form; quotes are published only after review (#320). */
function ShareExperienceCard() {
  const { data } = usePublicTestimonials()
  const submit = useSubmitTestimonial()
  const [quote, setQuote] = useState("")
  const [displayName, setDisplayName] = useState("")
  const [city, setCity] = useState("")
  const [consent, setConsent] = useState(false)

  const quoteLength = quote.trim().length
  const canSubmit =
    quoteLength >= MIN_QUOTE &&
    displayName.trim().length >= 2 &&
    consent &&
    Boolean(data?.consent_text)

  const onSubmit = (event: FormEvent) => {
    event.preventDefault()
    if (!canSubmit) return
    submit.mutate({
      quote: quote.trim(),
      display_name: displayName.trim(),
      city: city.trim() || null,
      consent,
    })
  }

  return (
    <Card data-testid="share-experience-card">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <MessageSquareQuote className="h-4 w-4" aria-hidden />
          Share your experience
        </CardTitle>
      </CardHeader>
      <CardContent>
        {submit.isSuccess ? (
          <output className="block" data-testid="testimonial-success">
            Thank you. We read every quote and publish it only after a review.
          </output>
        ) : (
          <form onSubmit={onSubmit} className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Did HeimPath help with your purchase? A short quote helps other
              expats decide.
            </p>
            <div className="space-y-1.5">
              <Label htmlFor="testimonial-quote">Your quote</Label>
              <Textarea
                id="testimonial-quote"
                value={quote}
                onChange={(e) => setQuote(e.target.value)}
                maxLength={MAX_QUOTE}
                rows={4}
                placeholder="What did HeimPath help you spot or decide?"
              />
              <p className="text-xs text-muted-foreground">
                {quoteLength < MIN_QUOTE
                  ? `At least ${MIN_QUOTE} characters`
                  : `${quoteLength}/${MAX_QUOTE}`}
              </p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="testimonial-name">Name as shown</Label>
                <Input
                  id="testimonial-name"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  maxLength={80}
                  placeholder="First name and initial, e.g. Priya S."
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="testimonial-city">City (optional)</Label>
                <Input
                  id="testimonial-city"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  maxLength={80}
                  placeholder="e.g. Berlin"
                />
              </div>
            </div>
            <div className="flex items-start gap-2">
              <Checkbox
                id="testimonial-consent"
                checked={consent}
                onCheckedChange={(v) => setConsent(v === true)}
                className="mt-0.5"
              />
              <Label
                htmlFor="testimonial-consent"
                className="text-sm leading-snug font-normal"
              >
                {data?.consent_text ?? "Loading consent text…"}
              </Label>
            </div>
            <LoadingButton
              type="submit"
              loading={submit.isPending}
              disabled={!canSubmit}
            >
              Send for review
            </LoadingButton>
            {submit.isError && (
              <p role="alert" className="text-sm text-destructive">
                {apiErrorMessage(
                  submit.error,
                  "Something went wrong. Please try again.",
                )}
              </p>
            )}
          </form>
        )}
      </CardContent>
    </Card>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { ShareExperienceCard }
