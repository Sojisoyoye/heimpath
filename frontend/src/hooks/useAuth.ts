import { useMutation, useQuery } from "@tanstack/react-query"
import { useNavigate } from "@tanstack/react-router"

import {
  type Body_login_login_access_token as AccessToken,
  AuthService,
  LoginService,
  type RegisterRequest,
  type UserPublic,
  UsersService,
} from "@/client"
import { ANALYTICS_EVENTS } from "@/common/constants/analyticsEvents"
import { safeRedirectPath } from "@/common/utils/safeRedirect"
import { getLocale } from "@/i18n/locales"
import { track } from "@/lib/analytics"
import { queryClient } from "@/query/client"
import { handleError } from "@/utils"
import { broadcastLogout } from "./useAuthSync"
import useCustomToast from "./useCustomToast"

/** Signup form data plus the token of the Turnstile bot check. */
interface ISignUpData extends RegisterRequest {
  turnstileToken?: string | null
}

/**
 * Returns true when the JS-readable `logged_in` cookie is present.
 * This cookie is set by the server on login alongside the HttpOnly
 * `access_token` cookie.  It lets us check auth state synchronously
 * (e.g. in TanStack Router `beforeLoad`) without touching localStorage.
 */
const isLoggedIn = () => {
  if (typeof document === "undefined") return false
  return document.cookie.split(";").some((c) => c.trim() === "logged_in=1")
}

const useAuth = (redirectTo?: string) => {
  const navigate = useNavigate()
  const { showErrorToast } = useCustomToast()

  const {
    data: user,
    error: userError,
    refetch: refetchUser,
  } = useQuery<UserPublic | null, Error>({
    queryKey: ["currentUser"],
    queryFn: UsersService.readUserMe,
    enabled: isLoggedIn(),
  })

  // Uses /auth/register which sets email_verified=False and sends a
  // verification email. SignUp renders a "check your email" confirmation
  // when isSuccess is true; onSuccess only records the analytics event.
  const signUpMutation = useMutation({
    // Saves the language the visitor signed up in (task #323) and sends the
    // Turnstile token of the signup bot check, when there is one.
    mutationFn: ({ turnstileToken, ...data }: ISignUpData) =>
      AuthService.register({
        requestBody: { ...data, preferred_language: getLocale() },
        xTurnstileToken: turnstileToken ?? undefined,
      }),
    onSuccess: () => track(ANALYTICS_EVENTS.signupCompleted),
    onError: handleError.bind(showErrorToast),
  })

  const login = async (data: AccessToken) => {
    await LoginService.loginAccessToken({ formData: data })
    queryClient.clear()
    // Auth tokens are stored in HttpOnly cookies by the server.
    // No localStorage write needed.
  }

  const loginMutation = useMutation({
    mutationFn: login,
    onSuccess: () => {
      const target = safeRedirectPath(redirectTo)
      if (target) {
        window.location.href = target
        return
      }
      navigate({ to: "/dashboard" })
    },
    onError: handleError.bind(showErrorToast),
  })

  const logout = async () => {
    try {
      // Ask the server to blacklist the refresh token (from cookie) and delete
      // auth cookies.  The server accepts an empty body and falls back to the
      // HttpOnly refresh_token cookie automatically.
      await AuthService.logout({ requestBody: {} })
    } catch {
      // Ignore errors — proceed with client-side cleanup regardless
    }
    queryClient.clear()
    localStorage.removeItem("heimpath-wizard-state")
    localStorage.removeItem("heimpath-wizard-step")
    localStorage.removeItem("heimpath-email-banner-dismissed-at")
    for (const key of Object.keys(localStorage)) {
      if (key.startsWith("property-evaluation-")) {
        localStorage.removeItem(key)
      }
    }
    // Notify other open tabs only after local cleanup is complete.
    broadcastLogout()
    navigate({ to: "/login" })
  }

  return {
    signUpMutation,
    loginMutation,
    logout,
    user,
    /** Set when the current user could not be loaded (gates show an error). */
    userError,
    refetchUser,
  }
}

export { isLoggedIn }
export default useAuth
