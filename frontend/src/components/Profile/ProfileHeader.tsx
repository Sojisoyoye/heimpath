/**
 * Profile Header Component
 * Displays user profile summary with avatar and subscription status
 */

import { Calendar, Globe, Mail } from "lucide-react"

import { RESIDENCY_STATUS_OPTIONS } from "@/common/constants"
import { cn } from "@/common/utils"
import { AvatarUpload } from "@/components/Profile/AvatarUpload"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent } from "@/components/ui/card"
import type { SubscriptionTier } from "@/models/user"

interface IProps {
  fullName: string
  email: string
  citizenship?: string
  subscriptionTier: SubscriptionTier
  /** Set when access comes from a HeimPath Pass rather than a legacy plan. */
  hasPass?: boolean
  emailVerified: boolean
  createdAt: string
  avatarUrl?: string | null
  className?: string
}

/******************************************************************************
                              Constants
******************************************************************************/

/** Labels for subscriptions from before the pass (kept as they were). */
const TIER_LABEL: Record<SubscriptionTier, string> = {
  free: "No pass",
  premium: "Premium",
  enterprise: "Enterprise",
}

const PASS_LABEL = "HeimPath Pass"

/******************************************************************************
                              Functions
******************************************************************************/

/** Human label for a stored residency status (raw value if unknown). */
function formatResidency(value: string): string {
  return RESIDENCY_STATUS_OPTIONS.find((o) => o.value === value)?.label ?? value
}

/** Format date for display. */
function formatDate(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  })
}

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Profile header with user info. */
function ProfileHeader(props: IProps) {
  const {
    fullName,
    email,
    citizenship,
    subscriptionTier,
    hasPass = false,
    emailVerified,
    createdAt,
    avatarUrl,
    className,
  } = props

  const tierLabel = hasPass ? PASS_LABEL : TIER_LABEL[subscriptionTier]

  return (
    <Card className={cn(className)}>
      <CardContent className="pt-6">
        <div className="flex flex-col sm:flex-row gap-6">
          {/* Avatar */}
          <AvatarUpload avatarUrl={avatarUrl} fullName={fullName} />

          {/* Info */}
          <div className="flex-1 space-y-3">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-2xl font-semibold text-foreground">
                  {fullName}
                </h2>
                <div className="flex items-center gap-2 mt-1">
                  <Badge variant="outline">{tierLabel}</Badge>
                  <Badge variant="outline">
                    {emailVerified ? "Verified" : "Unverified"}
                  </Badge>
                </div>
              </div>
            </div>

            <div className="grid gap-2 text-sm sm:grid-cols-3">
              <div className="flex items-center gap-2 text-muted-foreground">
                <Mail className="h-4 w-4" />
                <span className="truncate">{email}</span>
              </div>
              {citizenship && (
                <div className="flex items-center gap-2 text-muted-foreground">
                  <Globe className="h-4 w-4" />
                  <span>{formatResidency(citizenship)}</span>
                </div>
              )}
              <div className="flex items-center gap-2 text-muted-foreground">
                <Calendar className="h-4 w-4" />
                <span>Member since {formatDate(createdAt)}</span>
              </div>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { ProfileHeader }
