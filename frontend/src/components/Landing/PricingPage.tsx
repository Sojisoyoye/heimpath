import { Link } from "@tanstack/react-router"
import { Check, Loader2 } from "lucide-react"
import { useState } from "react"

import { BUYER_PASS } from "@/common/constants/buyerPass"
import { FEATURES } from "@/common/constants/features"
import { LAWS_LABEL } from "@/common/constants/marketing"
import { startBuyerPassCheckout } from "@/components/Billing/BuyerPassPaywall"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { isLoggedIn } from "@/hooks/useAuth"
import { AnimateIn } from "./AnimateIn"
import { LandingFooter } from "./LandingFooter"
import { LandingHeader } from "./LandingHeader"

/******************************************************************************
                              Constants
******************************************************************************/

const TIERS = [
  {
    id: "free",
    name: "Free",
    price: "€0",
    priceDetail: "no account needed",
    headline: "Learn the German buying process",
    description:
      "Free calculators and plain-English guides to understand the market before you commit.",
    highlight: false,
    features: [
      "Purchase cost, mortgage and rent-vs-buy calculators",
      `${LAWS_LABEL} explained in plain English`,
      "German property glossary (English)",
      "Articles and buying guides",
      ...(FEATURES.advancedCalculators
        ? ["State-by-state tax comparison"]
        : []),
    ],
  },
  {
    id: "buyer-pass",
    name: BUYER_PASS.name,
    price: BUYER_PASS.price,
    priceDetail: BUYER_PASS.priceDetail,
    headline: "Evaluate every flat before you commit",
    description:
      "Everything you need to go from first search to signed Kaufvertrag.",
    highlight: true,
    badge: "One-time payment",
    features: [...BUYER_PASS.features, "Everything in Free"],
  },
] as const

/******************************************************************************
                              Components
******************************************************************************/

interface ITierCardProps {
  tier: (typeof TIERS)[number]
}

/** Call to action: free tools, or Buyer Pass checkout (sign up first if needed). */
function TierCta({ tier }: ITierCardProps) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (tier.id === "free") {
    return (
      <Button size="lg" className="w-full" variant="outline" asChild>
        <Link to="/tools">Use the free tools</Link>
      </Button>
    )
  }
  if (!isLoggedIn()) {
    return (
      <Button size="lg" className="w-full" asChild>
        <Link to="/signup">Create account to buy</Link>
      </Button>
    )
  }
  const handleBuy = async () => {
    setError(null)
    setBusy(true)
    try {
      await startBuyerPassCheckout("/evaluate")
    } catch {
      setBusy(false)
      setError("Could not start checkout. Please try again.")
    }
  }
  return (
    <div className="w-full space-y-2">
      <Button
        size="lg"
        className="w-full gap-2"
        onClick={handleBuy}
        disabled={busy}
        data-testid="pricing-buy-pass"
      >
        {busy && <Loader2 className="h-4 w-4 animate-spin" />}
        Get the {BUYER_PASS.name}
      </Button>
      {error && (
        <p className="text-center text-xs text-destructive" role="alert">
          {error}
        </p>
      )}
    </div>
  )
}

function TierCard({ tier }: ITierCardProps) {
  return (
    <Card
      className={`relative flex h-full flex-col ${
        tier.highlight
          ? "border-blue-600 shadow-lg ring-1 ring-blue-600"
          : "border"
      }`}
    >
      {"badge" in tier && (
        <div className="absolute -top-3.5 left-1/2 -translate-x-1/2">
          <Badge className="bg-blue-600 text-white px-3 py-0.5 text-xs font-semibold shadow">
            {tier.badge}
          </Badge>
        </div>
      )}

      <CardHeader className="pb-4 pt-6">
        <CardTitle className="text-xl">{tier.name}</CardTitle>
        <CardDescription>{tier.description}</CardDescription>

        <div className="mt-4">
          <span className="text-4xl font-bold">{tier.price}</span>
          <span className="ml-1 text-sm text-muted-foreground">
            {tier.priceDetail}
          </span>
        </div>
      </CardHeader>

      <CardContent className="flex-1">
        <p className="mb-4 text-sm font-semibold">{tier.headline}</p>
        <ul className="space-y-2.5">
          {tier.features.map((f) => (
            <li key={f} className="flex items-start gap-2 text-sm">
              <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              <span>{f}</span>
            </li>
          ))}
        </ul>
      </CardContent>

      <CardFooter className="pt-4">
        <TierCta tier={tier} />
      </CardFooter>
    </Card>
  )
}

/** Default component. Pricing page: free tools and the one-time Buyer Pass. */
function PricingPage() {
  return (
    <div className="flex min-h-svh flex-col">
      <LandingHeader />

      <main className="flex-1">
        {/* Header */}
        <section className="bg-gradient-to-br from-blue-50 to-purple-50 py-20 dark:from-blue-950/30 dark:to-purple-950/30 md:py-28">
          <AnimateIn>
            <div className="mx-auto max-w-3xl px-4 text-center md:px-6">
              <Badge variant="secondary" className="mb-4">
                One price · no subscription
              </Badge>
              <h1 className="text-4xl font-bold tracking-tight md:text-5xl">
                The cheapest owner is the{" "}
                <span className="text-blue-600">expat who did the math</span>
              </h1>
              <p className="mt-6 text-lg text-muted-foreground">
                One Buyer Pass costs less than an hour with a German notary.
                Evaluate every flat you find, spot red flags early and follow a
                guided journey to the signed contract, in English.
              </p>
            </div>
          </AnimateIn>
        </section>

        {/* Pricing tiers */}
        <section className="py-16 md:py-24">
          <div className="mx-auto max-w-6xl px-4 md:px-6">
            <div className="mx-auto grid max-w-4xl gap-8 md:grid-cols-2">
              {TIERS.map((tier, i) => (
                <AnimateIn key={tier.id} delayMs={i * 100}>
                  <TierCard tier={tier} />
                </AnimateIn>
              ))}
            </div>

            <AnimateIn>
              <p className="mt-8 text-center text-xs text-muted-foreground">
                {BUYER_PASS.reassurance} Buying again adds 12 months to your
                current end date. Secure payment by Stripe.
              </p>
            </AnimateIn>
          </div>
        </section>

        {/* FAQ row */}
        <section className="border-t bg-muted/30 py-16">
          <div className="mx-auto max-w-3xl px-4 md:px-6">
            <AnimateIn>
              <h2 className="mb-10 text-center text-2xl font-bold">
                Common questions
              </h2>
            </AnimateIn>
            <AnimateIn>
              <dl className="space-y-6 text-sm">
                <div>
                  <dt className="font-semibold">
                    Do I need to be in Germany to use HeimPath?
                  </dt>
                  <dd className="mt-1 text-muted-foreground">
                    No. Most users start researching from abroad. The free
                    calculators and guides work without an account, so you can
                    do the rent-vs-buy maths before you relocate.
                  </dd>
                </div>
                <div>
                  <dt className="font-semibold">Is this a subscription?</dt>
                  <dd className="mt-1 text-muted-foreground">
                    No. The Buyer Pass is a single payment of {BUYER_PASS.price}{" "}
                    for 12 months of access. Nothing renews automatically; we
                    email you 14 days before it ends.
                  </dd>
                </div>
                <div>
                  <dt className="font-semibold">
                    What happens after the 12 months?
                  </dt>
                  <dd className="mt-1 text-muted-foreground">
                    Your saved properties stay in your account. Evaluating and
                    importing new listings is locked until you buy another pass,
                    which adds 12 months from your current end date.
                  </dd>
                </div>
                <div>
                  <dt className="font-semibold">
                    I already have a monthly plan. What changes?
                  </dt>
                  <dd className="mt-1 text-muted-foreground">
                    Nothing. Existing subscriptions keep full access and can be
                    managed or cancelled from Settings → Billing.
                  </dd>
                </div>
              </dl>
            </AnimateIn>
          </div>
        </section>
      </main>

      <LandingFooter />
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { PricingPage }
