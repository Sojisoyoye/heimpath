/**
 * Plan mutation hooks (one-time passes, task #312)
 */

import { useMutation, useQueryClient } from "@tanstack/react-query"

import {
  type PassCode,
  type SubscriptionResponse,
  SubscriptionsService,
} from "@/client"
import useCustomToast from "@/hooks/useCustomToast"
import { queryKeys } from "@/query/queryKeys"
import { handleError } from "@/utils"

/** sessionStorage key: the plan as it was when checkout started. */
const CHECKOUT_BASELINE_KEY = "heimpath.passCheckoutBaseline"

/** Identifies the pass state, so a change after checkout can be detected. */
function passSignature(plan: SubscriptionResponse | undefined): string {
  return `${plan?.pass_code ?? ""}|${plan?.pass_expires_at ?? ""}`
}

/******************************************************************************
                              Hooks
******************************************************************************/

/**
 * Start Stripe checkout for a pass and redirect the browser to it.
 * The pass is granted by the payment webhook, not by this call.
 */
function useStartPassCheckout() {
  const { showErrorToast } = useCustomToast()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (passCode: PassCode) => {
      const plan = queryClient.getQueryData<SubscriptionResponse>(
        queryKeys.subscriptions.current(),
      )
      try {
        sessionStorage.setItem(CHECKOUT_BASELINE_KEY, passSignature(plan))
      } catch {
        // Storage blocked: the return page falls back to "has a pass".
      }
      const origin = window.location.origin
      return SubscriptionsService.createPassCheckoutSession({
        requestBody: {
          pass_code: passCode,
          // The buy button is only enabled once the consent box is ticked.
          immediate_start_consent: true,
          success_url: `${origin}/settings?tab=plan&checkout=success`,
          cancel_url: `${window.location.href}`,
        },
      })
    },
    onSuccess: ({ url }) => {
      window.location.assign(url)
    },
    onError: handleError.bind(showErrorToast),
  })
}

/** Open the Stripe billing portal (grandfathered subscriptions only). */
function useOpenBillingPortal() {
  const { showErrorToast } = useCustomToast()

  return useMutation({
    mutationFn: () =>
      SubscriptionsService.createPortalSession({
        requestBody: { return_url: `${window.location.href}` },
      }),
    onSuccess: ({ url }) => {
      window.location.assign(url)
    },
    onError: handleError.bind(showErrorToast),
  })
}

/******************************************************************************
                              Export
******************************************************************************/

export {
  CHECKOUT_BASELINE_KEY,
  passSignature,
  useOpenBillingPortal,
  useStartPassCheckout,
}
