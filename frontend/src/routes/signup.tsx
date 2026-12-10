import { zodResolver } from "@hookform/resolvers/zod"
import {
  createFileRoute,
  Link as RouterLink,
  redirect,
} from "@tanstack/react-router"
import { MailCheck } from "lucide-react"
import { useState } from "react"
import { useForm } from "react-hook-form"
import { Trans, useTranslation } from "react-i18next"
import { z } from "zod"
import { seoMeta } from "@/common/seo"
import {
  rememberPostLoginRedirect,
  safeRedirectPath,
} from "@/common/utils/safeRedirect"
import { TurnstileWidget } from "@/components/Auth"
import { AuthLayout, AuthSwitchLine } from "@/components/Common/AuthLayout"
import { Button } from "@/components/ui/button"
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { LoadingButton } from "@/components/ui/loading-button"
import { PasswordInput } from "@/components/ui/password-input"
import useAuth, { isLoggedIn } from "@/hooks/useAuth"
import { i18next } from "@/i18n"
import { IS_TURNSTILE_CONFIGURED } from "@/lib/turnstile"

/******************************************************************************
                              Constants
******************************************************************************/

const formSchema = z
  .object({
    email: z
      .string()
      .min(1, { error: () => i18next.t("auth:validation.emailRequired") })
      .email({ error: () => i18next.t("auth:validation.emailInvalid") }),
    full_name: z
      .string()
      .min(1, { error: () => i18next.t("auth:validation.fullNameRequired") }),
    password: z
      .string()
      .min(1, { error: () => i18next.t("auth:validation.passwordRequired") })
      .min(8, { error: () => i18next.t("auth:validation.passwordMinLength") })
      .regex(/[A-Z]/, {
        error: () => i18next.t("auth:validation.passwordUppercase"),
      })
      .regex(/[0-9]/, {
        error: () => i18next.t("auth:validation.passwordNumber"),
      }),
    confirm_password: z
      .string()
      .min(1, { error: () => i18next.t("auth:validation.confirmRequired") }),
  })
  .refine((data) => data.password === data.confirm_password, {
    error: () => i18next.t("auth:validation.mismatch"),
    path: ["confirm_password"],
  })

type FormData = z.infer<typeof formSchema>

const LEGAL_LINK_CLASS =
  "rounded-sm underline underline-offset-4 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"

/******************************************************************************
                              Route
******************************************************************************/

export const Route = createFileRoute("/signup")({
  component: SignUp,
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
      title: i18next.t("auth:signup.metaTitle"),
      description: i18next.t("auth:signup.metaDescription"),
      path: "/signup",
    }),
  }),
})

/******************************************************************************
                              Components
******************************************************************************/

/** Shown after successful registration. */
function RegistrationSuccess(props: { email: string; redirectTo?: string }) {
  const { email, redirectTo } = props
  const { t } = useTranslation("auth")
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <MailCheck
          className="h-6 w-6 text-muted-foreground"
          aria-hidden="true"
        />
        <h1 className="mt-2 text-[28px] font-semibold leading-tight tracking-[-0.02em]">
          {t("common.checkEmail")}
        </h1>
        <p className="text-sm text-muted-foreground">
          <Trans
            t={t}
            i18nKey="signup.success.body"
            values={{ email }}
            components={{
              email: <span className="font-medium text-foreground" />,
            }}
          />
        </p>
      </div>
      <Button asChild className="h-10 w-full">
        <RouterLink to="/login" search={{ redirect: redirectTo }}>
          {t("signup.success.goToLogin")}
        </RouterLink>
      </Button>
    </div>
  )
}

/** Default component. Sign up page. */
function SignUp() {
  const { redirect: redirectTo } = Route.useSearch()
  const { signUpMutation } = useAuth(redirectTo)
  const { t } = useTranslation("auth")
  const form = useForm<FormData>({
    resolver: zodResolver(formSchema),
    mode: "onBlur",
    criteriaMode: "all",
    defaultValues: {
      email: "",
      full_name: "",
      password: "",
      confirm_password: "",
    },
  })

  // Bot check (Cloudflare Turnstile). A token can be used once, so a failed
  // signup asks for a new one via resetKey.
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null)
  const [turnstileResetKey, setTurnstileResetKey] = useState(0)
  const [captchaMessage, setCaptchaMessage] = useState<
    "waiting" | "unavailable" | null
  >(null)
  const [turnstileUnavailable, setTurnstileUnavailable] = useState(false)

  const onTurnstileToken = (token: string | null) => {
    setTurnstileToken(token)
    if (token) setCaptchaMessage(null)
  }

  const onSubmit = (data: FormData) => {
    if (signUpMutation.isPending) return
    if (IS_TURNSTILE_CONFIGURED && !turnstileToken) {
      setCaptchaMessage(turnstileUnavailable ? "unavailable" : "waiting")
      return
    }

    // Exclude confirm_password from submission data
    const { confirm_password: _, ...submitData } = data
    signUpMutation.mutate(
      { ...submitData, turnstileToken },
      {
        // The verification link cannot carry ?redirect=, so keep it for the
        // first login after verifying
        onSuccess: () => rememberPostLoginRedirect(redirectTo),
        onError: () => {
          if (IS_TURNSTILE_CONFIGURED) setTurnstileResetKey((key) => key + 1)
        },
      },
    )
  }

  if (signUpMutation.isSuccess) {
    return (
      <AuthLayout>
        <RegistrationSuccess
          email={form.getValues("email")}
          redirectTo={redirectTo}
        />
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
              {t("signup.title")}
            </h1>
            <p className="text-sm text-muted-foreground">
              {t("signup.subtitle")}
            </p>
          </div>

          <div className="grid gap-4">
            <FormField
              control={form.control}
              name="full_name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("signup.fields.fullName")}</FormLabel>
                  <FormControl>
                    <Input
                      data-testid="full-name-input"
                      placeholder={t("signup.fields.fullNamePlaceholder")}
                      type="text"
                      autoComplete="name"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage className="text-xs" />
                </FormItem>
              )}
            />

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

            <FormField
              control={form.control}
              name="password"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t("common.password")}</FormLabel>
                  <FormControl>
                    <PasswordInput
                      data-testid="password-input"
                      placeholder={t("signup.fields.passwordPlaceholder")}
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
                  <FormLabel>{t("signup.fields.confirmPassword")}</FormLabel>
                  <FormControl>
                    <PasswordInput
                      data-testid="confirm-password-input"
                      placeholder={t(
                        "signup.fields.confirmPasswordPlaceholder",
                      )}
                      autoComplete="new-password"
                      {...field}
                    />
                  </FormControl>
                  <FormMessage className="text-xs" />
                </FormItem>
              )}
            />

            {IS_TURNSTILE_CONFIGURED && (
              <TurnstileWidget
                onToken={onTurnstileToken}
                onUnavailable={() => setTurnstileUnavailable(true)}
                resetKey={turnstileResetKey}
              />
            )}

            <LoadingButton
              type="submit"
              className="mt-2 h-10 w-full"
              loading={signUpMutation.isPending}
            >
              {t("signup.submit")}
            </LoadingButton>

            {captchaMessage && (
              <p
                role="alert"
                data-testid="signup-captcha-message"
                className="text-xs text-destructive"
              >
                {t(`signup.captcha.${captchaMessage}`)}
              </p>
            )}
          </div>

          <p className="text-xs leading-relaxed text-muted-foreground">
            <Trans
              t={t}
              i18nKey="signup.legal"
              components={{
                terms: <RouterLink to="/terms" className={LEGAL_LINK_CLASS} />,
                privacy: (
                  <RouterLink to="/privacy" className={LEGAL_LINK_CLASS} />
                ),
              }}
            />
          </p>

          <AuthSwitchLine
            question={t("signup.haveAccount")}
            linkText={t("common.logIn")}
            to="/login"
            search={{ redirect: redirectTo }}
          />
        </form>
      </Form>
    </AuthLayout>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export default SignUp
