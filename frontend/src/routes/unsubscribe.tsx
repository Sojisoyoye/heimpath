/**
 * Unsubscribe Page
 * Public route — processes email unsubscribe tokens
 */

import { useMutation } from "@tanstack/react-query"
import {
  createFileRoute,
  Link as RouterLink,
  redirect,
} from "@tanstack/react-router"
import { AlertCircle, CheckCircle, Loader2 } from "lucide-react"
import { useEffect } from "react"
import { Trans, useTranslation } from "react-i18next"
import { z } from "zod"

import { AuthLayout } from "@/components/Common/AuthLayout"
import { i18next } from "@/i18n"
import enNotifications from "@/i18n/locales/en/notifications.json"
import { NotificationService } from "@/services/NotificationService"

/******************************************************************************
                              Constants
******************************************************************************/

type LabelledType = keyof typeof enNotifications.unsubscribe.types

function isLabelledType(value: string): value is LabelledType {
  return Object.hasOwn(enNotifications.unsubscribe.types, value)
}

const searchSchema = z.object({
  token: z.string().catch(""),
})

/******************************************************************************
                              Route
******************************************************************************/

export const Route = createFileRoute("/unsubscribe")({
  component: UnsubscribePage,
  validateSearch: searchSchema,
  beforeLoad: async ({ search }) => {
    if (!search.token) {
      throw redirect({ to: "/" })
    }
  },
  head: () => ({
    meta: [{ title: i18next.t("notifications:unsubscribe.metaTitle") }],
  }),
})

/******************************************************************************
                              Components
******************************************************************************/

function UnsubscribePage() {
  const { t } = useTranslation("notifications")
  const { token } = Route.useSearch()

  const mutation = useMutation({
    mutationFn: () => NotificationService.unsubscribe(token),
  })

  const { mutate } = mutation
  useEffect(() => {
    mutate()
  }, [mutate])

  const type = mutation.data?.notificationType ?? ""
  // Unknown types are shown as sent.
  const typeLabel = isLabelledType(type) ? t(`unsubscribe.types.${type}`) : type

  return (
    <AuthLayout>
      <div className="flex flex-col items-center gap-4 text-center">
        {mutation.isPending && (
          <>
            <Loader2 className="h-5 w-5 animate-spin text-primary" />
            <p className="text-sm text-muted-foreground">
              {t("unsubscribe.processing")}
            </p>
          </>
        )}

        {mutation.isSuccess && (
          <>
            <CheckCircle className="h-5 w-5 text-primary" />
            <div className="space-y-2">
              <h2 className="text-xl font-semibold">
                {t("unsubscribe.title")}
              </h2>
              <p className="text-sm text-muted-foreground">
                <Trans
                  t={t}
                  i18nKey="unsubscribe.body"
                  values={{ type: typeLabel }}
                  components={{ strong: <strong /> }}
                />
              </p>
              <p className="text-sm text-muted-foreground">
                {t("unsubscribe.manage")}
              </p>
            </div>
            <div className="mt-2 flex gap-3">
              <RouterLink
                to="/settings"
                className="inline-flex h-10 items-center justify-center rounded-md bg-primary px-6 text-sm font-medium text-primary-foreground hover:bg-primary/90"
              >
                {t("unsubscribe.settings")}
              </RouterLink>
              <RouterLink
                to="/"
                className="inline-flex h-10 items-center justify-center rounded-md border border-input bg-background px-6 text-sm font-medium hover:bg-accent"
              >
                {t("unsubscribe.home")}
              </RouterLink>
            </div>
          </>
        )}

        {mutation.isError && (
          <>
            <AlertCircle className="h-5 w-5 text-destructive" />
            <div className="space-y-2">
              <h2 className="text-xl font-semibold">
                {t("unsubscribe.failedTitle")}
              </h2>
              <p className="text-sm text-muted-foreground">
                {t("unsubscribe.failedBody")}
              </p>
            </div>
            <RouterLink
              to="/"
              className="mt-2 inline-flex h-10 items-center justify-center rounded-md border border-input bg-background px-8 text-sm font-medium hover:bg-accent"
            >
              {t("unsubscribe.goHome")}
            </RouterLink>
          </>
        )}
      </div>
    </AuthLayout>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export default UnsubscribePage
