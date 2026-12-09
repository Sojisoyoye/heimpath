/**
 * Buyer Pass Card (Settings → Billing)
 * Shows Buyer Pass status and expiry, lets the user buy or extend it, and
 * gives grandfathered subscribers access to the Stripe portal.
 */

import { useQuery } from "@tanstack/react-query"
import { CalendarClock, Crown, ExternalLink, Loader2 } from "lucide-react"
import { useState } from "react"

import { BUYER_PASS } from "@/common/constants/buyerPass"
import { formatDate } from "@/common/utils"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { BillingService } from "@/services/BillingService"
import { startBuyerPassCheckout } from "./BuyerPassPaywall"

const LEGACY_LABELS: Record<string, string> = {
  premium: "Premium subscription",
  enterprise: "Enterprise subscription",
}

/** Days from now until `iso` (rounded up, never negative). */
function daysUntil(iso: string): number {
  return Math.max(
    0,
    Math.ceil((new Date(iso).getTime() - Date.now()) / 86_400_000),
  )
}

function BuyerPassCard() {
  const returningFromCheckout =
    typeof window !== "undefined" &&
    new URLSearchParams(window.location.search).get("pass") === "success"
  const { data, isLoading } = useQuery({
    queryKey: ["billingStatus"],
    queryFn: () => BillingService.getStatus(),
    // After paying, poll briefly until the webhook has granted the pass
    refetchInterval: (query) =>
      returningFromCheckout && !query.state.data?.buyerPassActive
        ? 3000
        : false,
  })
  const [busy, setBusy] = useState<"checkout" | "portal" | null>(null)
  const [error, setError] = useState<string | null>(null)

  const handleBuy = async () => {
    setError(null)
    setBusy("checkout")
    try {
      await startBuyerPassCheckout("/settings")
    } catch {
      setBusy(null)
      setError("Could not start checkout. Please try again.")
    }
  }

  const handlePortal = async () => {
    setError(null)
    setBusy("portal")
    try {
      const url = await BillingService.openPortal(window.location.href)
      window.location.assign(url)
    } catch {
      setBusy(null)
      setError("Could not open billing management. Please try again.")
    }
  }

  if (isLoading || !data) {
    return <Skeleton className="h-56 w-full" />
  }

  const legacyLabel = data.hasSubscription ? LEGACY_LABELS[data.tier] : null
  const expiresAt = data.buyerPassActive ? data.buyerPassExpiresAt : null
  const isLifetime = expiresAt
    ? new Date(expiresAt).getFullYear() >= 9999
    : false

  return (
    <Card data-testid="buyer-pass-card">
      <CardHeader>
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <CardTitle className="flex items-center gap-2">
              <Crown className="h-5 w-5 text-teal-600" />
              {legacyLabel ?? BUYER_PASS.name}
            </CardTitle>
            <CardDescription>
              {legacyLabel
                ? "You keep your existing plan with full access."
                : `${BUYER_PASS.price} ${BUYER_PASS.priceDetail}. ${BUYER_PASS.reassurance}`}
            </CardDescription>
          </div>
          <Badge variant={data.hasPaidAccess ? "default" : "secondary"}>
            {data.hasPaidAccess ? "Active" : "Not active"}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {expiresAt && (
          <p
            className="flex items-center gap-2 text-sm"
            data-testid="pass-expiry"
          >
            <CalendarClock className="h-4 w-4 text-muted-foreground" />
            {isLifetime
              ? "Lifetime access"
              : `Active until ${formatDate(expiresAt)} (${daysUntil(expiresAt)} days left)`}
          </p>
        )}

        {!legacyLabel && (
          <>
            {!data.hasPaidAccess && (
              <ul className="space-y-1 text-sm text-muted-foreground">
                {BUYER_PASS.features.map((feature) => (
                  <li key={feature}>• {feature}</li>
                ))}
              </ul>
            )}
            <Button
              onClick={handleBuy}
              disabled={busy !== null || isLifetime}
              className="gap-2"
            >
              {busy === "checkout" && (
                <Loader2 className="h-4 w-4 animate-spin" />
              )}
              {data.buyerPassActive
                ? "Extend by 12 months"
                : `Get the Buyer Pass · ${BUYER_PASS.price}`}
            </Button>
            {data.buyerPassActive && !isLifetime && (
              <p className="text-xs text-muted-foreground">
                Extending adds 12 months to your current end date, so you don't
                lose any days.
              </p>
            )}
          </>
        )}

        {data.hasSubscription && (
          <Button
            variant="outline"
            onClick={handlePortal}
            disabled={busy !== null}
            className="gap-2"
          >
            {busy === "portal" ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <ExternalLink className="h-4 w-4" />
            )}
            Manage subscription
          </Button>
        )}

        {error && (
          <p className="text-sm text-destructive" role="alert">
            {error}
          </p>
        )}
      </CardContent>
    </Card>
  )
}

export { BuyerPassCard }
