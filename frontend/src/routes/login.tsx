import { zodResolver } from "@hookform/resolvers/zod"
import { useMutation } from "@tanstack/react-query"
import {
  createFileRoute,
  Link as RouterLink,
  redirect,
  useNavigate,
} from "@tanstack/react-router"
import { Mail } from "lucide-react"
import { useState } from "react"
import { useForm } from "react-hook-form"
import { Trans, useTranslation } from "react-i18next"
import { z } from "zod"

import type {
  Body_login_login_access_token as AccessToken,
  ApiError,
} from "@/client"
import { AuthService, LoginService } from "@/client"
import { seoMeta } from "@/common/seo"
import {
  safeRedirectPath,
  takePostLoginRedirect,
} from "@/common/utils/safeRedirect"
import { AuthLayout, AuthSwitchLine } from "@/components/Common/AuthLayout"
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
import { PasswordInput } from "@/components/ui/password-input"
import { isLoggedIn } from "@/hooks/useAuth"
import useCustomToast from "@/hooks/useCustomToast"
import { i18next } from "@/i18n"
import { queryClient } from "@/query/client"
import { handleError } from "@/utils"

const formSchema = z.object({
  username: z
    .string()
    .min(1, { error: () => i18next.t("auth:validation.emailRequired") })
    .email({ error: () => i18next.t("auth:validation.emailInvalid") }),
  password: z
    .string()
    .min(1, { error: () => i18next.t("auth:validation.passwordRequired") })
    .min(8, { error: () => i18next.t("auth:validation.passwordMinLength") }),
}) satisfies z.ZodType<AccessToken>

type FormData = z.infer<typeof formSchema>

export const Route = createFileRoute("/login")({
  component: Login,
  validateSearch: (search: Record<string, unknown>): { redirect?: string } => ({
    redirect: safeRedirectPath(search.redirect),
  }),
  beforeLoad: async () => {
    if (isLoggedIn()) {
      throw redirect({ to: "/dashboard" })
    }
  },
  head: () => ({
    ...seoMeta({
      title: i18next.t("auth:login.metaTitle"),
      description: i18next.t("auth:login.metaDescription"),
      path: "/login",
    }),
  }),
})

function Login() {
  const { t } = useTranslation("auth")
  const { redirect: redirectTo } = Route.useSearch()
  const navigate = useNavigate()
  const { showErrorToast, showSuccessToast } = useCustomToast()
  const [unverifiedEmail, setUnverifiedEmail] = useState<string | null>(null)
  const form = useForm<FormData>({
    resolver: zodResolver(formSchema),
    mode: "onBlur",
    criteriaMode: "all",
    defaultValues: {
      username: "",
      password: "",
    },
  })

  const loginMutation = useMutation({
    mutationFn: async (data: AccessToken) => {
      await LoginService.loginAccessToken({ formData: data })
      queryClient.clear()
    },
    onSuccess: () => {
      // ?redirect= wins; otherwise the target kept through signup and
      // email verification. Both are same-origin paths only.
      const stored = takePostLoginRedirect()
      const target = redirectTo ?? stored
      if (target) {
        globalThis.location.href = target
        return
      }
      navigate({ to: "/dashboard" })
    },
    onError: (err: Error) => {
      const apiErr = err as ApiError
      if (apiErr.status === 403) {
        setUnverifiedEmail(form.getValues("username"))
      } else {
        handleError.call(showErrorToast, err)
      }
    },
  })

  const resendMutation = useMutation({
    mutationFn: (email: string) =>
      AuthService.resendVerification({ requestBody: { email } }),
    onSuccess: () => showSuccessToast(t("login.unverified.resent")),
    onError: () => showErrorToast(t("login.unverified.resendFailed")),
  })

  const onSubmit = (data: FormData) => {
    if (loginMutation.isPending) return
    setUnverifiedEmail(null)
    loginMutation.mutate(data)
  }

  if (unverifiedEmail !== null) {
    return (
      <AuthLayout>
        <div className="flex flex-col gap-6">
          <div className="flex flex-col gap-2">
            <Mail
              className="h-6 w-6 text-muted-foreground"
              aria-hidden="true"
            />
            <h1 className="mt-2 text-[28px] font-semibold leading-tight tracking-[-0.02em]">
              {t("login.unverified.title")}
            </h1>
            <p className="text-sm text-muted-foreground">
              <Trans
                t={t}
                i18nKey="login.unverified.body"
                values={{ email: unverifiedEmail }}
                components={{
                  email: <span className="font-medium text-foreground" />,
                }}
              />
            </p>
          </div>

          <p className="rounded-md bg-muted px-4 py-3 text-sm text-muted-foreground">
            {t("login.unverified.spamHint")}
          </p>

          <LoadingButton
            type="button"
            className="h-10 w-full"
            loading={resendMutation.isPending}
            onClick={() => resendMutation.mutate(unverifiedEmail)}
          >
            {t("login.unverified.resend")}
          </LoadingButton>

          <button
            type="button"
            className="rounded-sm text-sm text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            onClick={() => setUnverifiedEmail(null)}
          >
            {t("login.unverified.back")}
          </button>
        </div>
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
          <div className="flex flex-col gap-2">
            <h1 className="text-[28px] font-semibold leading-tight tracking-[-0.02em]">
              {t("login.title")}
            </h1>
            <p className="text-sm text-muted-foreground">
              {t("login.subtitle")}
            </p>
          </div>

          <div className="grid gap-4">
            <FormField
              control={form.control}
              name="username"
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

            <FormField
              control={form.control}
              name="password"
              render={({ field }) => (
                <FormItem>
                  <div className="flex items-center">
                    <FormLabel>{t("common.password")}</FormLabel>
                    <RouterLink
                      to="/recover-password"
                      className="ml-auto rounded-sm text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                    >
                      {t("login.forgotPassword")}
                    </RouterLink>
                  </div>
                  <FormControl>
                    <PasswordInput
                      data-testid="password-input"
                      placeholder={t("login.passwordPlaceholder")}
                      autoComplete="current-password"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage className="text-xs" />
                </FormItem>
              )}
            />

            <LoadingButton
              type="submit"
              className="mt-2 h-10 w-full"
              loading={loginMutation.isPending}
            >
              {t("login.submit")}
            </LoadingButton>
          </div>

          <AuthSwitchLine
            question={t("login.newHere")}
            linkText={t("login.createAccount")}
            to="/signup"
          />
        </form>
      </Form>
    </AuthLayout>
  )
}

export default Login
