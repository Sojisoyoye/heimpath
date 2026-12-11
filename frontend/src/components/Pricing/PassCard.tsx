/**
 * Pass Card
 * The one-time HeimPath Pass (task #312), shared by the pricing page,
 * the settings plan tab and in-app paywalls.
 */

import { Link } from "@tanstack/react-router"
import type { TFunction } from "i18next"
import { Check, Loader2 } from "lucide-react"
import { type ReactNode, useEffect, useState } from "react"
import { Trans, useTranslation } from "react-i18next"
import type { PassCode } from "@/client"
import {
  formatPassPrice,
  IMMEDIATE_START_CONSENT_TEXT,
  PASS_FALLBACK,
} from "@/common/constants/passes"
import { cn } from "@/common/utils"
import {
  passFeature,
  passLaunchNote,
  passTagline,
  passTerm,
  passVatNote,
} from "@/common/utils/passCopy"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { useStartPassCheckout } from "@/hooks/mutations/useSubscriptionMutations"
import {
  useCurrentPlan,
  usePasses,
} from "@/hooks/queries/useSubscriptionQueries"
import { isLoggedIn } from "@/hooks/useAuth"

interface IProps {
  /** Where anonymous visitors return after signing up. */
  signupRedirect?: string
  className?: string
}

/******************************************************************************
                              Components
******************************************************************************/

interface IPassButtonProps {
  code: PassCode
  loggedIn: boolean
  availabilityKnown: boolean
  available: boolean
  consent: boolean
  buyLabel: string
  signupRedirect: string
}

/** Signed-in label: opening, loading, not on sale yet, or the buy text. */
function signedInLabel(
  t: TFunction<"pricing">,
  props: IPassButtonProps,
  pending: boolean,
): ReactNode {
  if (pending) {
    return (
      <>
        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
        {t("card.opening")}
      </>
    )
  }
  if (!props.availabilityKnown) return t("card.loading")
  if (!props.available) return t("card.availableSoon")
  return props.buyLabel
}

/** The card's one action: buy, wait for availability, or create an account. */
function PassButton(props: Readonly<IPassButtonProps>) {
  const { code, loggedIn, availabilityKnown, available, consent } = props
  const { t } = useTranslation("pricing")
  const checkout = useStartPassCheckout()

  if (loggedIn) {
    return (
      <Button
        size="lg"
        className="w-full"
        disabled={
          checkout.isPending || !availabilityKnown || !available || !consent
        }
        onClick={() => checkout.mutate(code)}
        data-testid={`buy-pass-${code}`}
      >
        {signedInLabel(t, props, checkout.isPending)}
      </Button>
    )
  }
  if (availabilityKnown && !available) {
    // Not on sale yet: don't send visitors to sign up for it.
    return (
      <Button
        size="lg"
        className="w-full"
        disabled
        data-testid={`buy-pass-${code}`}
      >
        {t("card.availableSoon")}
      </Button>
    )
  }
  return (
    <Button size="lg" className="w-full" asChild>
      <Link to="/signup" search={{ redirect: props.signupRedirect }}>
        {t("card.createAccount")}
      </Link>
    </Button>
  )
}

/** Default component. The pass with price, features and the buy button. */
function PassCard(props: IProps) {
  const { signupRedirect = "/pricing", className } = props
  const { t } = useTranslation("pricing")
  const { data } = usePasses()
  const { data: plan } = useCurrentPlan()
  // Read the auth cookie after mount so the prerendered (anonymous) markup
  // hydrates cleanly before switching to the signed-in button.
  const [loggedIn, setLoggedIn] = useState(false)
  useEffect(() => setLoggedIn(isLoggedIn()), [])
  // BGB §356(4), §357a(2): explicit request for immediate start, never
  // pre-ticked.
  const [consent, setConsent] = useState(false)

  // The fallback keeps prerendered pages useful, but it can't say whether the
  // pass is on sale: only the API's answer can show "Available soon".
  const livePass = data?.data[0]
  const pass = livePass ?? PASS_FALLBACK
  const availabilityKnown = livePass !== undefined
  const isExtending = Boolean(plan?.pass_code)
  const term = passTerm(pass.duration_months)
  const price = formatPassPrice(pass.price_eur_cents)
  const launchNote = passLaunchNote(pass)
  // BGB §312j(3): the button must say that clicking it means paying.
  const buyKey = isExtending ? "card.buyMore" : "card.buy"
  const buyLabel = pass.lifetime
    ? t("card.buyLifetime", { price })
    : t(buyKey, { price, count: pass.duration_months ?? 0 })

  return (
    <Card
      className={cn("mx-auto flex w-full max-w-md flex-col", className)}
      data-testid={`pass-card-${pass.code}`}
    >
      <CardHeader className="pb-4 pt-6">
        <CardTitle className="text-xl">{pass.name}</CardTitle>
        <CardDescription>{passTagline(pass.tagline)}</CardDescription>
        <div className="mt-4">
          <span className="text-4xl font-bold">{price}</span>
          <span className="ml-1 text-sm text-muted-foreground">{term},</span>
        </div>
        <p className="text-xs text-muted-foreground">
          {passVatNote(pass.vat_note ?? undefined)}
        </p>
        {launchNote && (
          <p
            className="mt-2 text-sm font-medium"
            data-testid="pass-launch-offer"
          >
            {launchNote}
          </p>
        )}
      </CardHeader>
      <CardContent className="flex-1">
        <ul className="space-y-2.5">
          {pass.features.map((feature) => (
            <li key={feature} className="flex items-start gap-2 text-sm">
              <Check className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{passFeature(feature)}</span>
            </li>
          ))}
        </ul>
      </CardContent>
      <CardFooter className="flex-col gap-3 pt-4">
        {loggedIn && pass.available && (
          <label
            htmlFor="pass-immediate-start"
            className="flex items-start gap-2 text-left text-xs leading-snug"
          >
            <Checkbox
              id="pass-immediate-start"
              checked={consent}
              onCheckedChange={(value) => setConsent(value === true)}
              className="mt-0.5"
              data-testid="pass-immediate-start-consent"
            />
            {/* TODO(legal-review): confirm this wording before launch. Kept
                in English in every language: the backend records and emails
                exactly this text as the consent given. */}
            <span>{IMMEDIATE_START_CONSENT_TEXT}</span>
          </label>
        )}
        <PassButton
          code={pass.code}
          loggedIn={loggedIn}
          availabilityKnown={availabilityKnown}
          available={pass.available}
          consent={consent}
          buyLabel={buyLabel}
          signupRedirect={signupRedirect}
        />
        <p className="text-center text-xs text-muted-foreground">
          {t("card.noRenewal")}
          {pass.lifetime ? " " : ` ${t("card.extends")} `}
          <Trans
            t={t}
            i18nKey="card.withdrawal"
            components={{ terms: <Link to="/terms" className="underline" /> }}
          />
        </p>
      </CardFooter>
    </Card>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { PassCard }
