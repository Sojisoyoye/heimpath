import { zodResolver } from "@hookform/resolvers/zod"
import { useMutation } from "@tanstack/react-query"
import {
  createFileRoute,
  Link as RouterLink,
  redirect,
} from "@tanstack/react-router"
import { Mail } from "lucide-react"
import { useForm } from "react-hook-form"
import { useTranslation } from "react-i18next"
import { z } from "zod"

import { AuthService } from "@/client"
import { AuthLayout } from "@/components/Common/AuthLayout"
import { Alert, AlertDescription } from "@/components/ui/alert"
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { LoadingButton } from "@/components/ui/loading-button"
import { isLoggedIn } from "@/hooks/useAuth"
import useCustomToast from "@/hooks/useCustomToast"
import { i18next } from "@/i18n"
import { handleError } from "@/utils"

const formSchema = z.object({
  email: z
    .string()
    .min(1, { error: () => i18next.t("auth:validation.emailRequired") })
    .email({ error: () => i18next.t("auth:validation.emailInvalid") }),
})

type FormData = z.infer<typeof formSchema>

export const Route = createFileRoute("/recover-password")({
  component: RecoverPassword,
  beforeLoad: async () => {
    if (isLoggedIn()) {
      throw redirect({ to: "/dashboard" })
    }
  },
  head: () => ({
    meta: [{ title: i18next.t("auth:recoverPassword.metaTitle") }],
  }),
})

function SuccessMessage() {
  const { t } = useTranslation("auth")
  return (
    <div className="flex flex-col items-center gap-4 text-center">
      <Mail className="h-5 w-5 text-primary" />
      <div className="space-y-2">
        <h2 className="text-xl font-semibold">{t("common.checkEmail")}</h2>
        <p className="text-sm text-muted-foreground">
          {t("recoverPassword.success.body")}
        </p>
      </div>
      <Alert className="mt-4 text-left">
        <AlertDescription className="text-xs">
          {t("recoverPassword.success.spamHint")}
        </AlertDescription>
      </Alert>
      <RouterLink
        to="/login"
        className="mt-2 text-sm font-medium text-primary hover:underline"
      >
        {t("common.backToSignIn")}
      </RouterLink>
    </div>
  )
}

function RecoverPassword() {
  const { t } = useTranslation("auth")
  const form = useForm<FormData>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      email: "",
    },
  })
  const { showSuccessToast, showErrorToast } = useCustomToast()

  const recoverPassword = async (data: FormData) => {
    await AuthService.forgotPassword({ requestBody: { email: data.email } })
  }

  const mutation = useMutation({
    mutationFn: recoverPassword,
    onSuccess: () => {
      showSuccessToast(t("recoverPassword.sent"))
    },
    onError: handleError.bind(showErrorToast),
  })

  const onSubmit = (data: FormData) => {
    if (mutation.isPending) return
    mutation.mutate(data)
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
            <h1 className="text-2xl font-bold">{t("recoverPassword.title")}</h1>
            <p className="text-sm text-muted-foreground">
              {t("recoverPassword.subtitle")}
            </p>
          </div>

          <div className="grid gap-4">
            <FormField
              control={form.control}
              name="email"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("common.email")}</FormLabel>
                  <FormControl>
                    <Input
                      data-testid="email-input"
                      placeholder={t("common.emailPlaceholder")}
                      type="email"
                      autoComplete="email"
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
              {t("recoverPassword.submit")}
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

export default RecoverPassword
