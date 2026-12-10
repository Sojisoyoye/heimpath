/**
 * Notifications Page
 * Full notification history at /notifications
 */

import { createFileRoute, Link } from "@tanstack/react-router"
import { Settings } from "lucide-react"
import { useTranslation } from "react-i18next"
import { NotificationCenter } from "@/components/Notifications/NotificationCenter"
import { Button } from "@/components/ui/button"
import { i18next } from "@/i18n"

/******************************************************************************
                              Route
******************************************************************************/

export const Route = createFileRoute("/_layout/notifications")({
  component: NotificationsPage,
  head: () => ({
    meta: [{ title: `${i18next.t("notifications:pageTitle")} - HeimPath` }],
  }),
})

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Notifications history page. */
function NotificationsPage() {
  const { t } = useTranslation("notifications")
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">{t("pageTitle")}</h1>
          <p className="text-sm text-muted-foreground">{t("subtitle")}</p>
        </div>
        <Button
          variant="ghost"
          size="icon"
          asChild
          title={t("settings")}
          aria-label={t("settings")}
        >
          <Link to="/settings">
            <Settings className="size-5" />
          </Link>
        </Button>
      </div>

      <NotificationCenter />
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export default NotificationsPage
