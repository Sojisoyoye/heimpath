/**
 * NotificationPreferences
 * Manage in-app and email notification toggles per notification type
 */

import { AlertCircle } from "lucide-react"
import { useTranslation } from "react-i18next"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { Switch } from "@/components/ui/switch"
import { useUpdateNotificationPreferences } from "@/hooks/mutations/useNotificationMutations"
import { useNotificationPreferences } from "@/hooks/queries/useNotificationQueries"
import type {
  NotificationPreferenceItem,
  NotificationType,
} from "@/models/notification"

/******************************************************************************
                              Constants
******************************************************************************/

interface CategoryGroup {
  /** Key under settings:notificationPrefs.categories. */
  key:
    | "plan"
    | "documents"
    | "calculators"
    | "legal"
    | "payments"
    | "system"
    | "digest"
  types: NotificationType[]
}

const NOTIFICATION_CATEGORIES: CategoryGroup[] = [
  { key: "plan", types: ["step_completed", "journey_deadline"] },
  { key: "documents", types: ["document_translated", "translation_failed"] },
  { key: "calculators", types: ["calculation_saved"] },
  { key: "legal", types: ["law_bookmarked"] },
  { key: "payments", types: ["payment_reminder", "subscription_expiring"] },
  { key: "system", types: ["system_announcement"] },
  { key: "digest", types: ["weekly_digest"] },
]

/******************************************************************************
                              Components
******************************************************************************/

/** Single row for a notification type with in-app and email switches. */
interface IPreferenceRowProps {
  item: NotificationPreferenceItem
  label: string
  onToggle: (
    type: NotificationType,
    field: "isInAppEnabled" | "isEmailEnabled",
    value: boolean,
  ) => void
}

function PreferenceRow(props: Readonly<IPreferenceRowProps>) {
  const { item, label, onToggle } = props
  const { t } = useTranslation("settings")

  return (
    <div className="flex items-center justify-between py-3">
      <span className="text-sm font-medium">{label}</span>
      <div className="flex items-center gap-6">
        <div className="flex items-center gap-2">
          <span className="text-xs text-muted-foreground hidden sm:inline">
            {t("notificationPrefs.inApp")}
          </span>
          <Switch
            checked={item.isInAppEnabled}
            onCheckedChange={(v) =>
              onToggle(item.notificationType, "isInAppEnabled", v)
            }
          />
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs text-muted-foreground hidden sm:inline">
            {t("notificationPrefs.email")}
          </span>
          <Switch
            checked={item.isEmailEnabled}
            onCheckedChange={(v) =>
              onToggle(item.notificationType, "isEmailEnabled", v)
            }
          />
        </div>
      </div>
    </div>
  )
}

/** Default component. Notification preferences management. */
function NotificationPreferences() {
  const { t } = useTranslation("settings")
  const { data, isLoading, isError } = useNotificationPreferences()
  const updateMutation = useUpdateNotificationPreferences()

  function handleToggle(
    type: NotificationType,
    field: "isInAppEnabled" | "isEmailEnabled",
    value: boolean,
  ) {
    if (!data) return

    const current = data.preferences.find((p) => p.notificationType === type)
    if (!current) return

    const updated: NotificationPreferenceItem = {
      ...current,
      [field]: value,
    }

    updateMutation.mutate({ preferences: [updated] })
  }

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>{t("notificationPrefs.title")}</CardTitle>
          <CardDescription>{t("notificationPrefs.loading")}</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {[
              "skeleton-1",
              "skeleton-2",
              "skeleton-3",
              "skeleton-4",
              "skeleton-5",
            ].map((id) => (
              <Skeleton key={id} className="h-10 w-full" />
            ))}
          </div>
        </CardContent>
      </Card>
    )
  }

  if (isError || !data) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>{t("notificationPrefs.title")}</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-2 text-destructive">
            <AlertCircle className="h-4 w-4" />
            <span className="text-sm">{t("notificationPrefs.loadError")}</span>
          </div>
        </CardContent>
      </Card>
    )
  }

  const prefMap = new Map(data.preferences.map((p) => [p.notificationType, p]))

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("notificationPrefs.title")}</CardTitle>
        <CardDescription>{t("notificationPrefs.description")}</CardDescription>
      </CardHeader>
      <CardContent>
        {/* Column labels */}
        <div className="flex items-center justify-end gap-6 pb-2 border-b mb-2">
          <span className="text-xs font-medium text-muted-foreground w-[72px] text-center hidden sm:block">
            {t("notificationPrefs.inApp")}
          </span>
          <span className="text-xs font-medium text-muted-foreground w-[72px] text-center hidden sm:block">
            {t("notificationPrefs.email")}
          </span>
        </div>

        {NOTIFICATION_CATEGORIES.map((category) => (
          <div key={category.key} className="mb-4 last:mb-0">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">
              {t(`notificationPrefs.categories.${category.key}`)}
            </h4>
            <div className="divide-y">
              {category.types.map((type) => {
                const pref = prefMap.get(type)
                if (!pref) return null
                return (
                  <PreferenceRow
                    key={type}
                    item={pref}
                    label={t(`notificationPrefs.types.${type}`)}
                    onToggle={handleToggle}
                  />
                )
              })}
            </div>
          </div>
        ))}
      </CardContent>
    </Card>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export default NotificationPreferences
