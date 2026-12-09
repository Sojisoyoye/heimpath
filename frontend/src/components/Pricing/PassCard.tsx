/**
 * Pass Card
 * The one-time HeimPath Pass (task #312), shared by the pricing page,
 * the settings plan tab and in-app paywalls.
 */

import { Link } from "@tanstack/react-router"
import { Check, Loader2 } from "lucide-react"
import { useEffect, useState } from "react"

import {
  formatPassPrice,
  formatPassTerm,
  IMMEDIATE_START_CONSENT_TEXT,
  PASS_FALLBACK,
  VAT_NOTE,
} from "@/common/constants/passes"
import { cn } from "@/common/utils"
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

/** Default component. The pass with price, features and the buy button. */
function PassCard(props: IProps) {
  const { signupRedirect = "/pricing", className } = props
  const { data } = usePasses()
  const checkout = useStartPassCheckout()
  const { data: plan } = useCurrentPlan()
  // Read the auth cookie after mount so the prerendered (anonymous) markup
  // hydrates cleanly before switching to the signed-in button.
  const [loggedIn, setLoggedIn] = useState(false)
  useEffect(() => setLoggedIn(isLoggedIn()), [])
  // BGB §356(4), §357a(2): explicit request for immediate start, never
  // pre-ticked.
  const [consent, setConsent] = useState(false)

  const pass = data?.data[0] ?? PASS_FALLBACK
  const isExtending = Boolean(plan?.pass_code)
  const term = formatPassTerm(pass.duration_months)
  const price = formatPassPrice(pass.price_eur_cents)
  // BGB §312j(3): the button must say that clicking it means paying.
  const buyLabel = pass.lifetime
    ? `Buy now – ${price}, lifetime access`
    : `Buy now – ${price} for ${pass.duration_months}${isExtending ? " more" : ""} months`

  return (
    <Card
      className={cn("mx-auto flex w-full max-w-md flex-col", className)}
      data-testid={`pass-card-${pass.code}`}
    >
      <CardHeader className="pb-4 pt-6">
        <CardTitle className="text-xl">{pass.name}</CardTitle>
        <CardDescription>{pass.tagline}</CardDescription>
        <div className="mt-4">
          <span className="text-4xl font-bold">{price}</span>
          <span className="ml-1 text-sm text-muted-foreground">{term},</span>
        </div>
        <p className="text-xs text-muted-foreground">
          {pass.vat_note ?? VAT_NOTE}
        </p>
      </CardHeader>
      <CardContent className="flex-1">
        <ul className="space-y-2.5">
          {pass.features.map((feature) => (
            <li key={feature} className="flex items-start gap-2 text-sm">
              <Check className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{feature}</span>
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
            {/* TODO(legal-review): confirm this wording before launch. */}
            <span>{IMMEDIATE_START_CONSENT_TEXT}</span>
          </label>
        )}
        {loggedIn ? (
          <Button
            size="lg"
            className="w-full"
            disabled={checkout.isPending || !pass.available || !consent}
            onClick={() => checkout.mutate(pass.code)}
            data-testid={`buy-pass-${pass.code}`}
          >
            {checkout.isPending ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Opening checkout…
              </>
            ) : !pass.available ? (
              "Available soon"
            ) : (
              buyLabel
            )}
          </Button>
        ) : !pass.available ? (
          // Not on sale yet: don't send visitors to sign up for it.
          <Button
            size="lg"
            className="w-full"
            disabled
            data-testid={`buy-pass-${pass.code}`}
          >
            Available soon
          </Button>
        ) : (
          <Button size="lg" className="w-full" asChild>
            <Link to="/signup" search={{ redirect: signupRedirect }}>
              Create account to buy
            </Link>
          </Button>
        )}
        <p className="text-center text-xs text-muted-foreground">
          No subscription and no automatic renewal.
          {pass.lifetime
            ? " "
            : " Buying again while your pass is active adds the new period after the current one ends. "}
          Your 14-day right of withdrawal is explained in our{" "}
          <Link to="/terms" className="underline">
            terms
          </Link>
          .
        </p>
      </CardFooter>
    </Card>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { PassCard }
