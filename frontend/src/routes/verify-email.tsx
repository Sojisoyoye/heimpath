import { useMutation } from "@tanstack/react-query"
import {
  createFileRoute,
  Link as RouterLink,
  redirect,
} from "@tanstack/react-router"
import { AlertCircle, CheckCircle, Loader2 } from "lucide-react"
import { useEffect } from "react"
import { z } from "zod"

import { AuthService } from "@/client"
import { AuthLayout } from "@/components/Common/AuthLayout"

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
    meta: [{ title: "Verify Email - HeimPath" }],
  }),
})

/******************************************************************************
                              Components
******************************************************************************/

function VerifyEmail() {
  const { token } = Route.useSearch()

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
              Verifying your email…
            </p>
          </>
        )}

        {mutation.isSuccess && (
          <>
            <CheckCircle className="h-5 w-5 text-primary" />
            <div className="space-y-2">
              <h2 className="text-xl font-semibold">Email verified!</h2>
              <p className="text-sm text-muted-foreground">
                Your account is now active. You can sign in.
              </p>
            </div>
            <RouterLink
              to="/login"
              className="mt-2 inline-flex h-10 items-center justify-center rounded-md bg-primary px-8 text-sm font-medium text-primary-foreground hover:bg-primary/90"
            >
              Log in
            </RouterLink>
          </>
        )}

        {mutation.isError && (
          <>
            <AlertCircle className="h-5 w-5 text-destructive" />
            <div className="space-y-2">
              <h2 className="text-xl font-semibold">Verification failed</h2>
              <p className="text-sm text-muted-foreground">
                This link is invalid or has expired. Request a new one from the
                sign-in page.
              </p>
            </div>
            <RouterLink
              to="/login"
              className="mt-2 inline-flex h-10 items-center justify-center rounded-md border border-input bg-background px-8 text-sm font-medium hover:bg-accent"
            >
              Back to sign in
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
