/**
 * Profile Header Component
 * Displays user profile summary with avatar and subscription status
 */

import { Calendar, Globe, Mail } from "lucide-react"
import { useTranslation } from "react-i18next"

import { RESIDENCY_STATUS_OPTIONS } from "@/common/constants"
import { cn } from "@/common/utils"
import { formatDate } from "@/common/utils/formatters"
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

/** Month and year, e.g. "December 2026" / "Dezember 2026". */
const MONTH_YEAR: Intl.DateTimeFormatOptions = {
  month: "long",
  year: "numeric",
}

/******************************************************************************
                              Functions
******************************************************************************/

type ResidencyValue = (typeof RESIDENCY_STATUS_OPTIONS)[number]["value"]

function isResidencyValue(value: string): value is ResidencyValue {
  return RESIDENCY_STATUS_OPTIONS.some((o) => o.value === value)
}

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Profile header with user info. */
function ProfileHeader(props: Readonly<IProps>) {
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

  const { t } = useTranslation(["settings", "plan"])

  // Labels for subscriptions from before the pass (kept as they were).
  const tierLabel = hasPass
    ? t("profileHeader.pass")
    : t(`profileHeader.tiers.${subscriptionTier}`)
  // Human label for a stored residency status (raw value if unknown).
  const residency =
    citizenship && isResidencyValue(citizenship)
      ? t(`plan:residency.options.${citizenship}`)
      : citizenship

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
                    {emailVerified
                      ? t("profileHeader.verified")
                      : t("profileHeader.unverified")}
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
                  <span>{residency}</span>
                </div>
              )}
              <div className="flex items-center gap-2 text-muted-foreground">
                <Calendar className="h-4 w-4" />
                <span>
                  {t("profileHeader.memberSince", {
                    date: formatDate(createdAt, MONTH_YEAR),
                  })}
                </span>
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
