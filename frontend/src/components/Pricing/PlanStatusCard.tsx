/**
 * Plan Status Card
 * Shows the user's current pass (or legacy subscription) and when it ends.
 */

import { CalendarClock, CreditCard, Loader2 } from "lucide-react"
import { Trans, useTranslation } from "react-i18next"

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
import { getLocale, type Locale } from "@/i18n/locales"

interface IProps {
  className?: string
}

/******************************************************************************
                              Functions
******************************************************************************/

// Pass end dates are Berlin calendar dates (the order confirmation uses the
// same zone), whatever the browser's time zone. English keeps the en-GB
// format ("11 December 2026"); German reads "11. Dezember 2026".
const DATE_LOCALE: Record<Locale, string> = { en: "en-GB", de: "de-DE" }
const DATE_FORMATTERS = new Map<string, Intl.DateTimeFormat>()

function formatPassDate(iso: string): string {
  const locale = DATE_LOCALE[getLocale()]
  let formatter = DATE_FORMATTERS.get(locale)
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(locale, {
      dateStyle: "long",
      timeZone: "Europe/Berlin",
    })
    DATE_FORMATTERS.set(locale, formatter)
  }
  return formatter.format(new Date(iso))
}

function daysUntil(iso: string): number {
  return Math.ceil((new Date(iso).getTime() - Date.now()) / 86_400_000)
}

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Current plan summary for the settings page. */
function PlanStatusCard(props: Readonly<IProps>) {
  const { className } = props
  const { t } = useTranslation("pricing")
  const { data: plan, isLoading } = useCurrentPlan()
  const portal = useOpenBillingPortal()

  if (isLoading || !plan) {
    return (
      <Card className={className}>
        <CardContent className="flex items-center gap-2 py-6 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" /> {t("status.loading")}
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
          {activePass ? plan.pass_name : t("status.noPass")}
        </CardTitle>
        <CardDescription>
          {lifetime ? (
            t("status.lifetime")
          ) : activePass && expiresAt ? (
            <Trans
              t={t}
              i18nKey="status.activeUntil"
              count={daysUntil(expiresAt)}
              values={{ date: formatPassDate(expiresAt) }}
              components={{ date: <strong /> }}
            />
          ) : expired ? (
            t("status.ended", { date: formatPassDate(expiresAt) })
          ) : (
            t("status.buy")
          )}
        </CardDescription>
      </CardHeader>
      {plan.has_legacy_subscription && (
        <CardContent className="flex flex-col gap-3 border-t pt-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-muted-foreground">{t("status.legacy")}</p>
          <Button
            variant="outline"
            onClick={() => portal.mutate()}
            disabled={portal.isPending}
          >
            <CreditCard className="mr-2 h-4 w-4" aria-hidden="true" />
            {t("status.manage")}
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
