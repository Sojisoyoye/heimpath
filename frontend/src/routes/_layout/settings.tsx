/**
 * Settings Page
 * User account settings and profile management
 */

import { createFileRoute } from "@tanstack/react-router"
import { Bell, Crown, Settings, Shield, User } from "lucide-react"
import { BuyerPassCard } from "@/components/Billing/BuyerPassCard"
import {
  DataExportButton,
  DeleteAccountModal,
  ProfileHeader,
} from "@/components/Profile"
import ChangePassword from "@/components/UserSettings/ChangePassword"
import NotificationPreferences from "@/components/UserSettings/NotificationPreferences"
import UserInformation from "@/components/UserSettings/UserInformation"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import useAuth from "@/hooks/useAuth"

/******************************************************************************
                              Route
******************************************************************************/

export const Route = createFileRoute("/_layout/settings")({
  component: SettingsPage,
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

/** True right after Stripe redirects back from a Buyer Pass checkout. */
function isReturningFromCheckout(): boolean {
  if (typeof window === "undefined") return false
  return new URLSearchParams(window.location.search).get("pass") === "success"
}

/** Billing tab content: the one-time Buyer Pass (#312). */
function SubscriptionTab() {
  return <BuyerPassCard />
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

      <Tabs
        defaultValue={isReturningFromCheckout() ? "subscription" : "profile"}
      >
        <TabsList className="grid w-full grid-cols-4 max-w-lg">
          <TabsTrigger value="profile" className="gap-2">
            <User className="h-4 w-4" />
            <span className="hidden sm:inline">Profile</span>
          </TabsTrigger>
          <TabsTrigger value="subscription" className="gap-2">
            <Crown className="h-4 w-4" />
            <span className="hidden sm:inline">Billing</span>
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

        <TabsContent value="subscription" className="mt-6">
          <SubscriptionTab />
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
