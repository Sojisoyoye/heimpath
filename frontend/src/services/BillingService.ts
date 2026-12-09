/**
 * Billing Service
 * One-time Buyer Pass checkout (#312) and the Stripe portal for
 * grandfathered subscribers.
 */

import { OpenAPI } from "@/client"
import { request } from "@/client/core/request"
import { PATHS } from "./common/Paths"
import { transformKeys } from "./common/transformKeys"

export interface BillingStatus {
  tier: string
  hasPaidAccess: boolean
  buyerPassActive: boolean
  buyerPassExpiresAt: string | null
  /** Grandfathered subscription that can be managed in the Stripe portal */
  hasSubscription: boolean
}

class BillingServiceClass {
  /** Current plan, Buyer Pass status and expiry. */
  async getStatus(): Promise<BillingStatus> {
    const response = await request<Record<string, unknown>>(OpenAPI, {
      method: "GET",
      url: PATHS.SUBSCRIPTIONS.CURRENT,
    })
    return transformKeys<BillingStatus>(response)
  }

  /**
   * Start Stripe checkout for the Buyer Pass and return the hosted page URL.
   * `returnPath` is the in-app page to land on after paying (e.g. /evaluate).
   */
  async startPassCheckout(returnPath = "/evaluate"): Promise<string> {
    const response = await request<{ url: string }>(OpenAPI, {
      method: "POST",
      url: PATHS.SUBSCRIPTIONS.PASS_CHECKOUT,
      body: { return_path: returnPath },
      mediaType: "application/json",
    })
    return response.url
  }

  /** Stripe customer portal for legacy subscribers. */
  async openPortal(returnUrl: string): Promise<string> {
    const response = await request<{ url: string }>(OpenAPI, {
      method: "POST",
      url: PATHS.SUBSCRIPTIONS.PORTAL,
      body: { return_url: returnUrl },
      mediaType: "application/json",
    })
    return response.url
  }
}

export const BillingService = new BillingServiceClass()
