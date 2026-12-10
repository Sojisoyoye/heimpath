import { useMutation, useQuery } from "@tanstack/react-query"
import { FileCheck2 } from "lucide-react"
import { type FormEvent, useState } from "react"

import { LeadsService } from "@/client"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { LoadingButton } from "@/components/ui/loading-button"
import { apiErrorMessage } from "@/hooks/queries/useBetaProgramQueries"
import { getLocale } from "@/i18n/locales"

/******************************************************************************
                              Types
******************************************************************************/

interface IProps {
  /** Where the offer is shown, stored with the lead (e.g. "checklist_page"). */
  source: string
  className?: string
}

/******************************************************************************
                              Functions
******************************************************************************/

function utmFromUrl(): Record<string, string> {
  if (typeof window === "undefined") return {}
  const params = new URLSearchParams(window.location.search)
  const utm: Record<string, string> = {}
  for (const key of ["utm_source", "utm_medium", "utm_campaign"]) {
    const value = params.get(key)
    if (value) utm[key] = value.slice(0, 100)
  }
  return utm
}

/******************************************************************************
                              Components
******************************************************************************/

/**
 * Email capture for the buying checklist (#315), with double opt-in.
 * Reusable: place it wherever the checklist should be offered.
 */
function LeadMagnetOffer(props: Readonly<IProps>) {
  const { source, className } = props
  const [email, setEmail] = useState("")
  const [consent, setConsent] = useState(false)
  const [website, setWebsite] = useState("")
  const { data: consentInfo } = useQuery({
    queryKey: ["leads", "consent"],
    queryFn: () => LeadsService.getConsentText(),
    staleTime: 60 * 60 * 1000,
  })
  const submit = useMutation({
    mutationFn: () =>
      LeadsService.requestChecklist({
        requestBody: {
          email: email.trim(),
          consent,
          source,
          website: website || null,
          // The checklist and tip emails go out in the page's language.
          language: getLocale(),
          ...utmFromUrl(),
        },
      }),
  })

  const canSubmit =
    email.trim().length > 3 && consent && Boolean(consentInfo?.consent_text)

  const onSubmit = (event: FormEvent) => {
    event.preventDefault()
    if (canSubmit) submit.mutate()
  }

  return (
    <Card className={className} data-testid="lead-magnet-offer">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg">
          <FileCheck2 className="h-5 w-5" aria-hidden />
          Get the free checklist
        </CardTitle>
      </CardHeader>
      <CardContent>
        {submit.isSuccess ? (
          <output className="block" data-testid="lead-magnet-success">
            {submit.data.message}
          </output>
        ) : (
          <form onSubmit={onSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="lead-email">Email</Label>
              <Input
                id="lead-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                required
              />
            </div>
            {/* Honeypot: hidden from people, filled in by bots. */}
            <div className="absolute -left-[9999px]" aria-hidden="true">
              <label htmlFor="lead-website">Website</label>
              <input
                id="lead-website"
                tabIndex={-1}
                autoComplete="off"
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
              />
            </div>
            <div className="flex items-start gap-2">
              <Checkbox
                id="lead-consent"
                checked={consent}
                onCheckedChange={(v) => setConsent(v === true)}
                className="mt-0.5"
              />
              <Label
                htmlFor="lead-consent"
                className="text-sm leading-snug font-normal"
              >
                <span>
                  {consentInfo?.consent_text ?? "Loading…"}{" "}
                  <a href="/privacy" className="underline underline-offset-4">
                    Privacy policy
                  </a>
                </span>
              </Label>
            </div>
            <LoadingButton
              type="submit"
              loading={submit.isPending}
              disabled={!canSubmit}
              className="w-full sm:w-auto"
            >
              Email me the checklist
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

export { LeadMagnetOffer }
