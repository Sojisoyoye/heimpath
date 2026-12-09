/**
 * Settings Page
 * User account settings and profile management
 */

import { useQueryClient } from "@tanstack/react-query"
import { createFileRoute, useNavigate } from "@tanstack/react-router"
import { Bell, Crown, Settings, Shield, User } from "lucide-react"
import { useEffect, useRef } from "react"
import type { SubscriptionResponse } from "@/client"
import { PassCard, PlanStatusCard } from "@/components/Pricing"
import {
  DataExportButton,
  DeleteAccountModal,
  ProfileHeader,
} from "@/components/Profile"
import ChangePassword from "@/components/UserSettings/ChangePassword"
import NotificationPreferences from "@/components/UserSettings/NotificationPreferences"
import UserInformation from "@/components/UserSettings/UserInformation"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  CHECKOUT_BASELINE_KEY,
  passSignature,
} from "@/hooks/mutations/useSubscriptionMutations"
import { useCurrentPlan } from "@/hooks/queries/useSubscriptionQueries"
import useAuth from "@/hooks/useAuth"
import useCustomToast from "@/hooks/useCustomToast"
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
    meta: [{ title: "Settings - HeimPath" }],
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
        emailVerified={user.email_verified ?? false}
        createdAt={user.created_at || new Date().toISOString()}
        avatarUrl={user.avatar_url ?? undefined}
      />
      <UserInformation />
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

/**
 * After Stripe redirects back, the webhook may land a few seconds later.
 * Refetch the plan until the purchase shows up (or give up after ~20 s).
 */
function useCheckoutReturn(isReturn: boolean, applied: boolean) {
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const { showSuccessToast } = useCustomToast()
  const toasted = useRef(false)

  useEffect(() => {
    if (!isReturn || toasted.current) return
    toasted.current = true
    showSuccessToast("Payment received. Activating your pass…")
  }, [isReturn, showSuccessToast])

  useEffect(() => {
    if (!isReturn) return
    if (applied) {
      try {
        sessionStorage.removeItem(CHECKOUT_BASELINE_KEY)
      } catch {
        // ignore
      }
      queryClient.invalidateQueries({ queryKey: ["currentUser"] })
      navigate({ to: "/settings", search: { tab: "plan" }, replace: true })
      return
    }
    let attempts = 0
    const timer = window.setInterval(() => {
      attempts += 1
      queryClient.invalidateQueries({
        queryKey: queryKeys.subscriptions.current(),
      })
      if (attempts >= 10) window.clearInterval(timer)
    }, 2000)
    return () => window.clearInterval(timer)
  }, [isReturn, applied, queryClient, navigate])
}

/** Plan tab content: current pass plus the pass to buy or extend. */
function PlanTab(props: { isCheckoutReturn: boolean }) {
  const { data: plan } = useCurrentPlan()
  useCheckoutReturn(props.isCheckoutReturn, isPurchaseApplied(plan))
  // Lifetime holders have nothing to buy; legacy subscribers must cancel
  // first (the status card says so; checkout would answer 409).
  const canBuy =
    plan !== undefined &&
    !(plan.pass_code && plan.pass_lifetime) &&
    !plan.has_legacy_subscription

  return (
    <div className="space-y-6">
      <PlanStatusCard />
      {canBuy && (
        <>
          <div>
            <h3 className="text-lg font-semibold">
              {plan?.pass_code ? "Extend your pass" : "Get the HeimPath Pass"}
            </h3>
            <p className="text-sm text-muted-foreground">
              Pay once. No subscription, nothing renews automatically.
            </p>
          </div>
          <PassCard />
        </>
      )}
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
  const { tab, checkout } = Route.useSearch()

  if (!currentUser) {
    return null
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <Settings className="h-6 w-6" />
          Settings
        </h1>
        <p className="text-muted-foreground">
          Manage your account settings and preferences
        </p>
      </div>

      <Tabs defaultValue={tab ?? (checkout ? "plan" : "profile")}>
        <TabsList className="grid w-full grid-cols-4 max-w-lg">
          <TabsTrigger value="profile" className="gap-2">
            <User className="h-4 w-4" />
            <span className="hidden sm:inline">Profile</span>
          </TabsTrigger>
          <TabsTrigger value="plan" className="gap-2">
            <Crown className="h-4 w-4" />
            <span className="hidden sm:inline">Plan</span>
          </TabsTrigger>
          <TabsTrigger value="notifications" className="gap-2">
            <Bell className="h-4 w-4" />
            <span className="hidden sm:inline">Notifications</span>
          </TabsTrigger>
          <TabsTrigger value="security" className="gap-2">
            <Shield className="h-4 w-4" />
            <span className="hidden sm:inline">Security</span>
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
