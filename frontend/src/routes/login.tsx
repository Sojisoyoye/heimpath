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
import { queryClient } from "@/query/client"
import { handleError } from "@/utils"

const formSchema = z.object({
  username: z
    .string()
    .min(1, { message: "Email is required" })
    .email({ message: "Please enter a valid email address" }),
  password: z
    .string()
    .min(1, { message: "Password is required" })
    .min(8, { message: "Password must be at least 8 characters" }),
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
      title: "Log In - HeimPath",
      description:
        "Log in to your HeimPath account to continue your German property buying journey.",
      path: "/login",
    }),
  }),
})

function Login() {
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
    onSuccess: () =>
      showSuccessToast("Verification email sent. Check your inbox."),
    onError: () =>
      showErrorToast("Failed to send verification email. Please try again."),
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
              Verify your email
            </h1>
            <p className="text-sm text-muted-foreground">
              We sent a verification link to{" "}
              <span className="font-medium text-foreground">
                {unverifiedEmail}
              </span>
              . Click the link in the email to activate your account.
            </p>
          </div>

          <p className="rounded-md bg-muted px-4 py-3 text-sm text-muted-foreground">
            Can&apos;t find the email? Check your spam or junk folder.
          </p>

          <LoadingButton
            type="button"
            className="h-10 w-full"
            loading={resendMutation.isPending}
            onClick={() => resendMutation.mutate(unverifiedEmail)}
          >
            Resend verification email
          </LoadingButton>

          <button
            type="button"
            className="rounded-sm text-sm text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            onClick={() => setUnverifiedEmail(null)}
          >
            ← Back to log in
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
              Log in
            </h1>
            <p className="text-sm text-muted-foreground">
              Use the email and password you signed up with.
            </p>
          </div>

          <div className="grid gap-4">
            <FormField
              control={form.control}
              name="username"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Email</FormLabel>
                  <FormControl>
                    <Input
                      data-testid="email-input"
                      placeholder="you@example.com"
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
                    <FormLabel>Password</FormLabel>
                    <RouterLink
                      to="/recover-password"
                      className="ml-auto rounded-sm text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                    >
                      Forgot password?
                    </RouterLink>
                  </div>
                  <FormControl>
                    <PasswordInput
                      data-testid="password-input"
                      placeholder="Enter your password"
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
              Log in
            </LoadingButton>
          </div>

          <AuthSwitchLine
            question="New to HeimPath?"
            linkText="Create an account"
            to="/signup"
          />
        </form>
      </Form>
    </AuthLayout>
  )
}

export default Login
