import { redirect } from "@tanstack/react-router"

import { FEATURES, type FeatureKey } from "@/common/constants/features"

/**
 * Route `beforeLoad` guard for feature-flagged sections.
 * Redirects to the dashboard when the feature is disabled at build time.
 */
export function requireFeature(feature: FeatureKey) {
  return () => {
    if (!FEATURES[feature]) {
      throw redirect({ to: "/dashboard" })
    }
  }
}
