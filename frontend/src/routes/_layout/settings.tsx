/**
 * Settings Page
 * User account settings and profile management
 */

import { useQueryClient } from "@tanstack/react-query"
import { createFileRoute, useNavigate } from "@tanstack/react-router"
import { Bell, Loader2, Shield, Ticket, User } from "lucide-react"
import { useEffect, useRef, useState } from "react"
import { useTranslation } from "react-i18next"
import type { SubscriptionResponse } from "@/client"
import { ANALYTICS_EVENTS } from "@/common/constants/analyticsEvents"
import { FEATURES } from "@/common/constants/features"
import { formatPassOffer, PASS_FALLBACK } from "@/common/constants/passes"
import { RedeemCodeCard, ShareExperienceCard } from "@/components/Beta"
import { PassCard, PlanStatusCard } from "@/components/Pricing"
import {
  DataExportButton,
  DeleteAccountModal,
  ProfileHeader,
} from "@/components/Profile"
import ChangePassword from "@/components/UserSettings/ChangePassword"
import { LanguageSettings } from "@/components/UserSettings/LanguageSettings"
import NotificationPreferences from "@/components/UserSettings/NotificationPreferences"
import UserInformation from "@/components/UserSettings/UserInformation"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  CHECKOUT_BASELINE_KEY,
  passSignature,
} from "@/hooks/mutations/useSubscriptionMutations"
import {
  useCurrentPlan,
  usePasses,
} from "@/hooks/queries/useSubscriptionQueries"
import useAuth from "@/hooks/useAuth"
import useCustomToast from "@/hooks/useCustomToast"
import { i18next } from "@/i18n"
import { track } from "@/lib/analytics"
import { queryKeys } from "@/query/queryKeys"

/******************************************************************************
                              Route
******************************************************************************/

const TABS = ["profile", "plan", "notifications", "security"] as const
type SettingsTab = (typeof TABS)[number]

interface ISettingsSearch {
  tab?: SettingsTab
  checkout?: "success"
}

export const Route = createFileRoute("/_layout/settings")({
  component: SettingsPage,
  validateSearch: (search: Record<string, unknown>): ISettingsSearch => ({
    tab: TABS.includes(search.tab as SettingsTab)
      ? (search.tab as SettingsTab)
      : undefined,
    checkout: search.checkout === "success" ? "success" : undefined,
  }),
  head: () => ({
    meta: [{ title: `${i18next.t("settings:pageTitle")} - HeimPath` }],
  }),
})

/******************************************************************************
                              Components
******************************************************************************/

/** Profile tab content. */
function ProfileTab() {
  const { user } = useAuth()

  if (!user) return null

  return (
    <div className="space-y-6">
      <ProfileHeader
        fullName={user.full_name || "User"}
        email={user.email}
        citizenship={user.citizenship ?? undefined}
        subscriptionTier={user.subscription_tier || "free"}
        hasPass={Boolean(user.pass_code) && user.subscription_tier !== "free"}
        emailVerified={user.email_verified ?? false}
        createdAt={user.created_at || new Date().toISOString()}
        avatarUrl={user.avatar_url ?? undefined}
      />
      <UserInformation />
      {FEATURES.germanLanguage && <LanguageSettings />}
    </div>
  )
}

function readBaseline(): string | null {
  try {
    return sessionStorage.getItem(CHECKOUT_BASELINE_KEY)
  } catch {
    return null
  }
}

/**
 * True once the webhook has applied the purchase: the pass state differs from
 * the one saved when checkout started (a new pass, or a later end date when
 * extending). Without a saved baseline, any active pass counts.
 */
function isPurchaseApplied(plan: SubscriptionResponse | undefined): boolean {
  if (!plan?.pass_code) return false
  const baseline = readBaseline()
  return baseline === null || passSignature(plan) !== baseline
}

type CheckoutReturnState = "processing" | "delayed" | null

const CHECKOUT_POLL_ATTEMPTS = 10
const CHECKOUT_POLL_MS = 2000

/**
 * After Stripe redirects back, the webhook may land a few seconds later, and
 * asynchronous payment methods (SEPA, bank transfers) can take days. So we
 * never say "payment received": we say it is processing, refetch the plan for
 * ~20 s, and then tell the buyer we will email them (the order confirmation
 * goes out when the pass is granted). ?checkout=success is removed from the
 * URL straight away so a reload or a shared link does not repeat this.
 */
function useCheckoutReturn(
  isReturn: boolean,
  applied: boolean,
): CheckoutReturnState {
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const { showSuccessToast } = useCustomToast()
  // The toast helper is a new function on every render; keep it out of the
  // effect dependencies so re-renders do not restart the polling.
  const toastRef = useRef(showSuccessToast)
  toastRef.current = showSuccessToast
  // Remember the return across the URL clean-up below.
  const [returning] = useState(isReturn)
  const [state, setState] = useState<CheckoutReturnState>(
    isReturn ? "processing" : null,
  )
  const done = useRef(false)

  useEffect(() => {
    if (!isReturn) return
    navigate({ to: "/settings", search: { tab: "plan" }, replace: true })
  }, [isReturn, navigate])

  useEffect(() => {
    if (!returning || done.current) return
    if (applied) {
      done.current = true
      try {
        sessionStorage.removeItem(CHECKOUT_BASELINE_KEY)
      } catch {
        // ignore
      }
      queryClient.invalidateQueries({ queryKey: ["currentUser"] })
      setState(null)
      // Counted once, when the returned checkout is applied. A payment that
      // only settles days later (SEPA) is not counted here.
      track(ANALYTICS_EVENTS.passPurchased)
      toastRef.current("Your HeimPath Pass is active.")
      return
    }
    let attempts = 0
    const timer = window.setInterval(() => {
      attempts += 1
      queryClient.invalidateQueries({
        queryKey: queryKeys.subscriptions.current(),
      })
      if (attempts >= CHECKOUT_POLL_ATTEMPTS) {
        window.clearInterval(timer)
        setState("delayed")
      }
    }, CHECKOUT_POLL_MS)
    return () => window.clearInterval(timer)
  }, [returning, applied, queryClient])

  return state
}

/** Status line shown while a returned checkout has not been applied yet. */
function CheckoutReturnNotice(props: { state: CheckoutReturnState }) {
  if (!props.state) return null
  return (
    <output
      data-testid="checkout-return-status"
      className="flex items-start gap-2 rounded-md border bg-muted/50 p-4 text-sm"
    >
      {props.state === "processing" && (
        <Loader2 className="mt-0.5 h-4 w-4 shrink-0 animate-spin" />
      )}
      <p>
        {props.state === "processing"
          ? "Payment processing. Your pass starts as soon as the payment is confirmed."
          : "Your payment is still processing. Some payment methods take a few days. We'll email you as soon as your pass is active."}
      </p>
    </output>
  )
}

/** Plan tab content: current pass plus the pass to buy or extend. */
function PlanTab(props: { isCheckoutReturn: boolean }) {
  const { data: plan } = useCurrentPlan()
  const { data: passes } = usePasses()
  const pass = passes?.data[0] ?? PASS_FALLBACK
  const returnState = useCheckoutReturn(
    props.isCheckoutReturn,
    isPurchaseApplied(plan),
  )
  // Lifetime holders have nothing to buy; legacy subscribers must cancel
  // first (the status card says so; checkout would answer 409).
  const canBuy =
    plan !== undefined &&
    !(plan.pass_code && plan.pass_lifetime) &&
    !plan.has_legacy_subscription

  return (
    <div className="space-y-6">
      <CheckoutReturnNotice state={returnState} />
      <PlanStatusCard />
      {canBuy && (
        <>
          <div>
            <h3 className="text-lg font-semibold">
              {plan?.pass_code ? "Extend your pass" : "Get the HeimPath Pass"}
            </h3>
            <p className="text-sm text-muted-foreground">
              {formatPassOffer(pass)}. No subscription, nothing renews
              automatically.
            </p>
          </div>
          <PassCard />
        </>
      )}
      {canBuy && <RedeemCodeCard />}
      {plan?.pass_code && <ShareExperienceCard />}
    </div>
  )
}

/** Security tab content. */
function SecurityTab() {
  const { user } = useAuth()

  return (
    <div className="space-y-6">
      <ChangePassword />
      <DataExportButton />
      {user && <DeleteAccountModal email={user.email} />}
    </div>
  )
}

/** Default component. Settings page with tabs. */
function SettingsPage() {
  const { user: currentUser } = useAuth()
  const { t } = useTranslation("settings")
  const { tab, checkout } = Route.useSearch()
  const navigate = useNavigate()
  // The tab follows the URL, so links to ?tab=plan work from Settings too.
  const activeTab: SettingsTab = tab ?? (checkout ? "plan" : "profile")
  const selectTab = (value: string) => {
    if (!TABS.includes(value as SettingsTab)) return
    navigate({
      to: "/settings",
      search: { tab: value as SettingsTab },
      replace: true,
    })
  }

  if (!currentUser) {
    return null
  }

  return (
    // Same centred column and heading as the other app pages.
    <div className="mx-auto max-w-[760px] space-y-6">
      <div>
        <h1 className="text-[28px] font-semibold leading-[1.15] tracking-[-0.02em] md:text-[32px]">
          {t("pageTitle")}
        </h1>
        <p className="mt-1.5 text-muted-foreground">{t("subtitle")}</p>
      </div>

      <Tabs value={activeTab} onValueChange={selectTab}>
        <TabsList className="grid w-full grid-cols-4 max-w-lg">
          <TabsTrigger
            value="profile"
            className="gap-2"
            aria-label={t("tabs.profile")}
          >
            <User className="h-4 w-4" aria-hidden />
            <span className="hidden sm:inline">{t("tabs.profile")}</span>
          </TabsTrigger>
          <TabsTrigger
            value="plan"
            className="gap-2"
            aria-label={t("tabs.plan")}
          >
            <Ticket className="h-4 w-4" aria-hidden />
            <span className="hidden sm:inline">{t("tabs.plan")}</span>
          </TabsTrigger>
          <TabsTrigger
            value="notifications"
            className="gap-2"
            aria-label={t("tabs.notifications")}
          >
            <Bell className="h-4 w-4" aria-hidden />
            <span className="hidden sm:inline">{t("tabs.notifications")}</span>
          </TabsTrigger>
          <TabsTrigger
            value="security"
            className="gap-2"
            aria-label={t("tabs.security")}
          >
            <Shield className="h-4 w-4" aria-hidden />
            <span className="hidden sm:inline">{t("tabs.security")}</span>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="profile" className="mt-6">
          <ProfileTab />
        </TabsContent>

        <TabsContent value="plan" className="mt-6">
          <PlanTab isCheckoutReturn={checkout === "success"} />
        </TabsContent>

        <TabsContent value="notifications" className="mt-6">
          <NotificationPreferences />
        </TabsContent>

        <TabsContent value="security" className="mt-6">
          <SecurityTab />
        </TabsContent>
      </Tabs>
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export default SettingsPage
