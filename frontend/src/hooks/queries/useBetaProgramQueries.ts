/**
 * Beta program hooks (task #320): pass redeem codes and testimonials.
 */

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

import {
  AdminService,
  ApiError,
  SubscriptionsService,
  type TestimonialSubmit,
  TestimonialsService,
} from "@/client"
import { queryKeys } from "@/query/queryKeys"

/******************************************************************************
                              Helpers
******************************************************************************/

/** The `message` of a `{code, message}` API error, or a fallback. */
export function apiErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof ApiError) {
    const detail = (err.body as { detail?: unknown } | undefined)?.detail
    if (detail && typeof detail === "object" && "message" in detail) {
      const message = (detail as { message?: unknown }).message
      if (typeof message === "string") return message
    }
    if (typeof detail === "string") return detail
  }
  return fallback
}

/******************************************************************************
                              User hooks
******************************************************************************/

/** Redeem a beta code; refreshes the plan and the current user. */
export function useRedeemPassCode() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (code: string) =>
      SubscriptionsService.redeemPassCode({ requestBody: { code } }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.subscriptions.all })
      queryClient.invalidateQueries({ queryKey: ["currentUser"] })
    },
  })
}

/** Approved testimonials plus the consent wording for the form. */
export function usePublicTestimonials() {
  return useQuery({
    queryKey: queryKeys.testimonials.public(),
    queryFn: () => TestimonialsService.listTestimonials(),
    staleTime: 10 * 60 * 1000,
  })
}

/** Submit a testimonial for review. */
export function useSubmitTestimonial() {
  return useMutation({
    mutationFn: (body: TestimonialSubmit) =>
      TestimonialsService.submitTestimonial({ requestBody: body }),
  })
}

/******************************************************************************
                              Admin hooks
******************************************************************************/

export type PassCodeState = "all" | "unused" | "redeemed"
export type TestimonialState = "all" | "pending" | "approved"

export function useAdminPassCodes(state: PassCodeState) {
  return useQuery({
    queryKey: queryKeys.passCodes.list(state),
    queryFn: () => AdminService.listPassCodes({ state }),
  })
}

export function useCreatePassCodes() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (body: {
      count: number
      duration_months: number
      source?: string
      expires_at?: string
    }) => AdminService.createPassCodes({ requestBody: body }),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: queryKeys.passCodes.all }),
  })
}

export function useRevokePassCode() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (codeId: string) => AdminService.revokePassCode({ codeId }),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: queryKeys.passCodes.all }),
  })
}

export function useAdminTestimonials(state: TestimonialState) {
  return useQuery({
    queryKey: queryKeys.testimonials.admin(state),
    queryFn: () => AdminService.listAllTestimonials({ state }),
  })
}

export function useSetTestimonialApproval() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (args: { id: string; isApproved: boolean }) =>
      AdminService.setTestimonialApproval({
        testimonialId: args.id,
        requestBody: { is_approved: args.isApproved },
      }),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: queryKeys.testimonials.all }),
  })
}

export function useDeleteTestimonial() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) =>
      AdminService.deleteTestimonial({ testimonialId: id }),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: queryKeys.testimonials.all }),
  })
}
