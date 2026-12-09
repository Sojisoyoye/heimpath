/**
 * Plan query hooks (one-time passes, task #312)
 */

import { useQuery } from "@tanstack/react-query"

import { SubscriptionsService } from "@/client"
import { isLoggedIn } from "@/hooks/useAuth"
import { queryKeys } from "@/query/queryKeys"

/** Public pass catalog for pricing UIs. */
export function usePasses() {
  return useQuery({
    queryKey: queryKeys.subscriptions.passes(),
    queryFn: () => SubscriptionsService.listPasses(),
    staleTime: 5 * 60 * 1000,
  })
}

/** The signed-in user's plan: effective tier, pass and legacy subscription. */
export function useCurrentPlan() {
  return useQuery({
    queryKey: queryKeys.subscriptions.current(),
    queryFn: () => SubscriptionsService.getCurrentSubscription(),
    enabled: isLoggedIn(),
  })
}
