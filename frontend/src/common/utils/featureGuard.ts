import { redirect } from "@tanstack/react-router"

import { FEATURES, type FeatureKey } from "@/common/constants/features"
import { isLoggedIn } from "@/hooks/useAuth"

/**
 * Route `beforeLoad` guard for feature-flagged sections.
 * Redirects to the dashboard when the feature is disabled at build time, or
 * to the landing page for anonymous visitors on public routes (sending them
 * to /dashboard would only bounce them on to /login).
 */
export function requireFeature(feature: FeatureKey) {
  return () => {
    if (!FEATURES[feature]) {
      throw redirect({ to: isLoggedIn() ? "/dashboard" : "/" })
    }
  }
}
