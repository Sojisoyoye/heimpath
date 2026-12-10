import { zodResolver } from "@hookform/resolvers/zod"
import { useMutation } from "@tanstack/react-query"
import {
  createFileRoute,
  Link as RouterLink,
  redirect,
} from "@tanstack/react-router"
import { CheckCircle } from "lucide-react"
import { useForm } from "react-hook-form"
import { useTranslation } from "react-i18next"
import { z } from "zod"

import { AuthService } from "@/client"
import { AuthLayout } from "@/components/Common/AuthLayout"
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import { LoadingButton } from "@/components/ui/loading-button"
import { PasswordInput } from "@/components/ui/password-input"
import { isLoggedIn } from "@/hooks/useAuth"
import useCustomToast from "@/hooks/useCustomToast"
import { i18next } from "@/i18n"
import { handleError } from "@/utils"

/******************************************************************************
                              Constants
******************************************************************************/

const searchSchema = z.object({
  token: z.string().catch(""),
})

const formSchema = z
  .object({
    new_password: z
      .string()
      .min(1, { error: () => i18next.t("auth:validation.passwordRequired") })
      .min(8, { error: () => i18next.t("auth:validation.passwordMinLength") })
      .regex(/[A-Z]/, {
        error: () => i18next.t("auth:validation.uppercase"),
      })
      .regex(/[0-9]/, { error: () => i18next.t("auth:validation.number") }),
    confirm_password: z
      .string()
      .min(1, { error: () => i18next.t("auth:validation.confirmRequired") }),
  })
  .refine((data) => data.new_password === data.confirm_password, {
    error: () => i18next.t("auth:validation.mismatch"),
    path: ["confirm_password"],
  })

type FormData = z.infer<typeof formSchema>

/******************************************************************************
                              Route
******************************************************************************/

export const Route = createFileRoute("/reset-password")({
  component: ResetPassword,
  validateSearch: searchSchema,
  beforeLoad: async ({ search }) => {
    if (isLoggedIn()) {
      throw redirect({ to: "/dashboard" })
    }
    if (!search.token) {
      throw redirect({ to: "/login" })
    }
  },
  head: () => ({
    meta: [{ title: i18next.t("auth:resetPassword.metaTitle") }],
  }),
})

/******************************************************************************
                              Components
******************************************************************************/

/** Success message after password is reset. */
function SuccessMessage() {
  const { t } = useTranslation("auth")
  return (
    <div className="flex flex-col items-center gap-4 text-center">
      <CheckCircle className="h-5 w-5 text-primary" />
      <div className="space-y-2">
        <h2 className="text-xl font-semibold">
          {t("resetPassword.success.title")}
        </h2>
        <p className="text-sm text-muted-foreground">
          {t("resetPassword.success.body")}
        </p>
      </div>
      <RouterLink
        to="/login"
        className="mt-2 inline-flex h-10 items-center justify-center rounded-md bg-primary px-8 text-sm font-medium text-primary-foreground hover:bg-primary/90"
      >
        {t("resetPassword.success.logIn")}
      </RouterLink>
    </div>
  )
}

/** Default component. Reset password page. */
function ResetPassword() {
  const { token } = Route.useSearch()
  const { t } = useTranslation("auth")
  const { showSuccessToast, showErrorToast } = useCustomToast()

  const form = useForm<FormData>({
    resolver: zodResolver(formSchema),
    mode: "onBlur",
    criteriaMode: "all",
    defaultValues: {
      new_password: "",
      confirm_password: "",
    },
  })

  const mutation = useMutation({
    mutationFn: (data: { new_password: string; token: string }) =>
      AuthService.resetPassword({ requestBody: data }),
    onSuccess: () => {
      showSuccessToast(t("resetPassword.updated"))
    },
    onError: handleError.bind(showErrorToast),
  })

  const onSubmit = (data: FormData) => {
    mutation.mutate({ new_password: data.new_password, token })
  }

  if (mutation.isSuccess) {
    return (
      <AuthLayout>
        <SuccessMessage />
      </AuthLayout>
    )
  }

  return (
    <AuthLayout>
      <Form {...form}>
        <form
          onSubmit={form.handleSubmit(onSubmit)}
          className="flex flex-col gap-6"
        >
          <div className="flex flex-col items-center gap-2 text-center">
            <h1 className="text-2xl font-bold">{t("resetPassword.title")}</h1>
            <p className="text-sm text-muted-foreground">
              {t("resetPassword.subtitle")}
            </p>
          </div>

          <div className="grid gap-4">
            <FormField
              control={form.control}
              name="new_password"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("resetPassword.fields.newPassword")}</FormLabel>
                  <FormControl>
                    <PasswordInput
                      data-testid="new-password-input"
                      placeholder={t(
                        "resetPassword.fields.newPasswordPlaceholder",
                      )}
                      autoComplete="new-password"
                      {...field}
                    />
                  </FormControl>
                  <FormDescription className="text-xs">
                    {t("common.passwordHint")}
                  </FormDescription>
                  <FormMessage className="text-xs" />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="confirm_password"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>
                    {t("resetPassword.fields.confirmPassword")}
                  </FormLabel>
                  <FormControl>
                    <PasswordInput
                      data-testid="confirm-password-input"
                      placeholder={t(
                        "resetPassword.fields.confirmPasswordPlaceholder",
                      )}
                      autoComplete="new-password"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage className="text-xs" />
                </FormItem>
              )}
            />

            <LoadingButton
              type="submit"
              className="w-full"
              loading={mutation.isPending}
            >
              {t("resetPassword.submit")}
            </LoadingButton>
          </div>

          <div className="text-center text-sm text-muted-foreground">
            {t("common.rememberPassword")}{" "}
            <RouterLink
              to="/login"
              className="font-medium text-foreground underline underline-offset-4 hover:text-primary"
            >
              {t("common.logIn")}
            </RouterLink>
          </div>
        </form>
      </Form>
    </AuthLayout>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export default ResetPassword
