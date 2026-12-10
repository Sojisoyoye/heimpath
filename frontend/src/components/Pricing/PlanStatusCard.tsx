/**
 * Plan Status Card
 * Shows the user's current pass (or legacy subscription) and when it ends.
 */

import { CalendarClock, CreditCard, Loader2 } from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { useOpenBillingPortal } from "@/hooks/mutations/useSubscriptionMutations"
import { useCurrentPlan } from "@/hooks/queries/useSubscriptionQueries"

interface IProps {
  className?: string
}

/******************************************************************************
                              Functions
******************************************************************************/

// Pass end dates are Berlin calendar dates (the order confirmation uses the
// same zone), whatever the browser's time zone.
const DATE = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "long",
  timeZone: "Europe/Berlin",
})

function daysUntil(iso: string): number {
  return Math.ceil((new Date(iso).getTime() - Date.now()) / 86_400_000)
}

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Current plan summary for the settings page. */
function PlanStatusCard(props: IProps) {
  const { className } = props
  const { data: plan, isLoading } = useCurrentPlan()
  const portal = useOpenBillingPortal()

  if (isLoading || !plan) {
    return (
      <Card className={className}>
        <CardContent className="flex items-center gap-2 py-6 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" /> Loading your plan…
        </CardContent>
      </Card>
    )
  }

  const expiresAt = plan.pass_expires_at
  const lifetime = Boolean(plan.pass_code && plan.pass_lifetime)
  const activePass = Boolean(plan.pass_code)
  const expired = !plan.pass_code && expiresAt && daysUntil(expiresAt) <= 0

  return (
    <Card className={className} data-testid="plan-status">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <CalendarClock className="h-5 w-5" aria-hidden="true" />
          {activePass ? plan.pass_name : "No active pass"}
        </CardTitle>
        <CardDescription>
          {lifetime ? (
            "Lifetime access. Nothing to renew, nothing to pay again."
          ) : activePass && expiresAt ? (
            <>
              Full access until{" "}
              <strong>{DATE.format(new Date(expiresAt))}</strong> (
              {daysUntil(expiresAt)} days left). No automatic renewal.
            </>
          ) : expired ? (
            <>
              Your pass ended on {DATE.format(new Date(expiresAt))}. Your saved
              data is still here; buy the pass again to keep using it.
            </>
          ) : (
            "Buy the one-time HeimPath Pass to evaluate and save properties."
          )}
        </CardDescription>
      </CardHeader>
      {plan.has_legacy_subscription && (
        <CardContent className="flex flex-col gap-3 border-t pt-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-muted-foreground">
            You have a monthly subscription from before the pass existed. You
            keep it as long as you like. To switch to the one-time pass, cancel
            your subscription first and buy the pass once it has ended.
          </p>
          <Button
            variant="outline"
            onClick={() => portal.mutate()}
            disabled={portal.isPending}
          >
            <CreditCard className="mr-2 h-4 w-4" aria-hidden="true" />
            Manage subscription
          </Button>
        </CardContent>
      )}
    </Card>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { PlanStatusCard }
