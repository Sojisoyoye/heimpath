import { zodResolver } from "@hookform/resolvers/zod"
import {
  createFileRoute,
  Link as RouterLink,
  redirect,
} from "@tanstack/react-router"
import { MailCheck } from "lucide-react"
import { useForm } from "react-hook-form"
import { z } from "zod"
import { seoMeta } from "@/common/seo"
import {
  rememberPostLoginRedirect,
  safeRedirectPath,
} from "@/common/utils/safeRedirect"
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

/******************************************************************************
                              Constants
******************************************************************************/

const formSchema = z
  .object({
    email: z
      .string()
      .min(1, { message: "Email is required" })
      .email({ message: "Please enter a valid email address" }),
    full_name: z.string().min(1, { message: "Full name is required" }),
    password: z
      .string()
      .min(1, { message: "Password is required" })
      .min(8, { message: "Password must be at least 8 characters" })
      .regex(/[A-Z]/, {
        message: "Password must contain at least one uppercase letter",
      })
      .regex(/[0-9]/, { message: "Password must contain at least one number" }),
    confirm_password: z
      .string()
      .min(1, { message: "Please confirm your password" }),
  })
  .refine((data) => data.password === data.confirm_password, {
    message: "Passwords don't match",
    path: ["confirm_password"],
  })

type FormData = z.infer<typeof formSchema>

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
      title: "Sign Up - HeimPath",
      description:
        "Create a HeimPath account to start your guided German property buying journey with personalised steps and financial tools.",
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
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <MailCheck
          className="h-6 w-6 text-muted-foreground"
          aria-hidden="true"
        />
        <h1 className="mt-2 text-[28px] font-semibold leading-tight tracking-[-0.02em]">
          Check your email
        </h1>
        <p className="text-sm text-muted-foreground">
          We sent a verification link to{" "}
          <span className="font-medium text-foreground">{email}</span>. Click
          the link to activate your account.
        </p>
      </div>
      <Button asChild className="h-10 w-full">
        <RouterLink to="/login" search={{ redirect: redirectTo }}>
          Go to log in
        </RouterLink>
      </Button>
    </div>
  )
}

/** Default component. Sign up page. */
function SignUp() {
  const { redirect: redirectTo } = Route.useSearch()
  const { signUpMutation } = useAuth(redirectTo)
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

  const onSubmit = (data: FormData) => {
    if (signUpMutation.isPending) return

    // Exclude confirm_password from submission data
    const { confirm_password: _, ...submitData } = data
    signUpMutation.mutate(submitData, {
      // The verification link cannot carry ?redirect=, so keep it for the
      // first login after verifying
      onSuccess: () => rememberPostLoginRedirect(redirectTo),
    })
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
              Create your account
            </h1>
            <p className="text-sm text-muted-foreground">
              See what a German property will cost you each month.
            </p>
          </div>

          <div className="grid gap-4">
            <FormField
              control={form.control}
              name="full_name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Full name</FormLabel>
                  <FormControl>
                    <Input
                      data-testid="full-name-input"
                      placeholder="John Doe"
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
                  <FormLabel>Password</FormLabel>
                  <FormControl>
                    <PasswordInput
                      data-testid="password-input"
                      placeholder="Create a strong password"
                      autoComplete="new-password"
                      {...field}
                    />
                  </FormControl>
                  <FormDescription className="text-xs">
                    Min 8 characters with uppercase and number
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
                  <FormLabel>Confirm password</FormLabel>
                  <FormControl>
                    <PasswordInput
                      data-testid="confirm-password-input"
                      placeholder="Confirm your password"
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
              className="mt-2 h-10 w-full"
              loading={signUpMutation.isPending}
            >
              Create account
            </LoadingButton>
          </div>

          <p className="text-xs leading-relaxed text-muted-foreground">
            By creating an account, you agree to our{" "}
            <RouterLink
              to="/terms"
              className="rounded-sm underline underline-offset-4 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            >
              Terms of Service
            </RouterLink>{" "}
            and{" "}
            <RouterLink
              to="/privacy"
              className="rounded-sm underline underline-offset-4 hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            >
              Privacy Policy
            </RouterLink>
          </p>

          <AuthSwitchLine
            question="Already have an account?"
            linkText="Log in"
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
