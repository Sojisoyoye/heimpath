/**
 * Buyer Pass Paywall
 * Shown in place of paid tools (property evaluation, listing import) for
 * users without paid access. One product: the one-time Buyer Pass (#312).
 */

import { useQueryClient } from "@tanstack/react-query"
import { Check, Loader2, ShieldCheck, Sparkles } from "lucide-react"
import { useEffect, useState } from "react"

import { ApiError } from "@/client"
import { BUYER_PASS } from "@/common/constants/buyerPass"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { BillingService } from "@/services/BillingService"

interface IProps {
  /** In-app path to return to after checkout, e.g. "/evaluate" */
  returnPath: string
  title?: string
}

const ACTIVATION_POLL_MS = 3000
const ACTIVATION_MAX_POLLS = 20

/** True when Stripe redirected back here after a successful payment. */
function isReturningFromCheckout(): boolean {
  if (typeof window === "undefined") return false
  return new URLSearchParams(window.location.search).get("pass") === "success"
}

/** Start checkout and send the browser to Stripe. */
export async function startBuyerPassCheckout(returnPath: string) {
  const url = await BillingService.startPassCheckout(returnPath)
  window.location.assign(url)
}

/** Default component. Paywall card with the Buyer Pass offer. */
function BuyerPassPaywall(props: IProps) {
  const { returnPath, title = "Evaluate properties with the Buyer Pass" } =
    props
  const queryClient = useQueryClient()
  const [isRedirecting, setIsRedirecting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [isActivating, setIsActivating] = useState(isReturningFromCheckout)

  // After paying, the webhook may take a few seconds: refresh the user until
  // the pass shows up (the parent gate then renders the tool).
  useEffect(() => {
    if (!isActivating) return
    let polls = 0
    const timer = setInterval(() => {
      polls += 1
      queryClient.invalidateQueries({ queryKey: ["currentUser"] })
      if (polls >= ACTIVATION_MAX_POLLS) {
        clearInterval(timer)
        setIsActivating(false)
        setError(
          "Your payment went through, but activation is taking longer than usual. Refresh in a minute or contact support.",
        )
      }
    }, ACTIVATION_POLL_MS)
    return () => clearInterval(timer)
  }, [isActivating, queryClient])

  const handleBuy = async () => {
    setError(null)
    setIsRedirecting(true)
    try {
      await startBuyerPassCheckout(returnPath)
    } catch (err) {
      setIsRedirecting(false)
      setError(
        err instanceof ApiError && err.status === 503
          ? "Payments aren't available right now. Please try again later."
          : "Could not start checkout. Please try again.",
      )
    }
  }

  if (isActivating) {
    return (
      <Card className="mx-auto max-w-xl" data-testid="buyer-pass-activating">
        <CardContent className="flex flex-col items-center gap-3 py-12 text-center">
          <Loader2 className="h-8 w-8 animate-spin text-teal-600" />
          <p className="text-lg font-semibold">Payment received</p>
          <p className="text-sm text-muted-foreground">
            Activating your Buyer Pass. This usually takes a few seconds.
          </p>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card className="mx-auto max-w-xl" data-testid="buyer-pass-paywall">
      <CardHeader className="text-center">
        <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-teal-100 dark:bg-teal-900/40">
          <Sparkles className="h-6 w-6 text-teal-600 dark:text-teal-400" />
        </div>
        <CardTitle className="text-xl">{title}</CardTitle>
        <CardDescription>
          Check cashflow, costs and red flags for every flat you consider,
          before you commit.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="text-center">
          <p className="text-4xl font-bold tracking-tight">
            {BUYER_PASS.price}
          </p>
          <p className="text-sm text-muted-foreground">
            {BUYER_PASS.priceDetail}
          </p>
        </div>
        <ul className="space-y-2">
          {BUYER_PASS.features.map((feature) => (
            <li key={feature} className="flex items-start gap-2 text-sm">
              <Check className="mt-0.5 h-4 w-4 shrink-0 text-teal-600" />
              {feature}
            </li>
          ))}
        </ul>
        <Button
          className="w-full gap-2"
          size="lg"
          onClick={handleBuy}
          disabled={isRedirecting}
          data-testid="buy-buyer-pass"
        >
          {isRedirecting && <Loader2 className="h-4 w-4 animate-spin" />}
          {isRedirecting ? "Opening checkout…" : "Get the Buyer Pass"}
        </Button>
        {error && (
          <p className="text-center text-sm text-destructive" role="alert">
            {error}
          </p>
        )}
        <p className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
          <ShieldCheck className="h-3.5 w-3.5" />
          {BUYER_PASS.reassurance} Secure payment by Stripe.
        </p>
      </CardContent>
    </Card>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { BuyerPassPaywall }
