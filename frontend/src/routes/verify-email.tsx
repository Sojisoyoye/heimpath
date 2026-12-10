import { useMutation } from "@tanstack/react-query"
import {
  createFileRoute,
  Link as RouterLink,
  redirect,
} from "@tanstack/react-router"
import { AlertCircle, CheckCircle, Loader2 } from "lucide-react"
import { useEffect } from "react"
import { useTranslation } from "react-i18next"
import { z } from "zod"

import { AuthService } from "@/client"
import { AuthLayout } from "@/components/Common/AuthLayout"
import { i18next } from "@/i18n"

/******************************************************************************
                              Constants
******************************************************************************/

const searchSchema = z.object({
  token: z.string().catch(""),
})

/******************************************************************************
                              Route
******************************************************************************/

export const Route = createFileRoute("/verify-email")({
  component: VerifyEmail,
  validateSearch: searchSchema,
  beforeLoad: async ({ search }) => {
    if (!search.token) {
      throw redirect({ to: "/login" })
    }
  },
  head: () => ({
    meta: [{ title: i18next.t("auth:verifyEmail.metaTitle") }],
  }),
})

/******************************************************************************
                              Components
******************************************************************************/

function VerifyEmail() {
  const { token } = Route.useSearch()
  const { t } = useTranslation("auth")

  const mutation = useMutation({
    mutationFn: () => AuthService.verifyEmail({ requestBody: { token } }),
  })

  const { mutate } = mutation
  useEffect(() => {
    mutate()
  }, [mutate])

  return (
    <AuthLayout>
      <div className="flex flex-col items-center gap-4 text-center">
        {mutation.isPending && (
          <>
            <Loader2 className="h-5 w-5 animate-spin text-primary" />
            <p className="text-sm text-muted-foreground">
              {t("verifyEmail.verifying")}
            </p>
          </>
        )}

        {mutation.isSuccess && (
          <>
            <CheckCircle className="h-5 w-5 text-primary" />
            <div className="space-y-2">
              <h2 className="text-xl font-semibold">
                {t("verifyEmail.success.title")}
              </h2>
              <p className="text-sm text-muted-foreground">
                {t("verifyEmail.success.body")}
              </p>
            </div>
            <RouterLink
              to="/login"
              className="mt-2 inline-flex h-10 items-center justify-center rounded-md bg-primary px-8 text-sm font-medium text-primary-foreground hover:bg-primary/90"
            >
              {t("common.logIn")}
            </RouterLink>
          </>
        )}

        {mutation.isError && (
          <>
            <AlertCircle className="h-5 w-5 text-destructive" />
            <div className="space-y-2">
              <h2 className="text-xl font-semibold">
                {t("verifyEmail.error.title")}
              </h2>
              <p className="text-sm text-muted-foreground">
                {t("verifyEmail.error.body")}
              </p>
            </div>
            <RouterLink
              to="/login"
              className="mt-2 inline-flex h-10 items-center justify-center rounded-md border border-input bg-background px-8 text-sm font-medium hover:bg-accent"
            >
              {t("common.backToSignIn")}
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

export default VerifyEmail
