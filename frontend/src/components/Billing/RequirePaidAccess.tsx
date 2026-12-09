/**
 * RequirePaidAccess
 * Renders its children for users with paid access (Buyer Pass, legacy plan
 * or admin) and the Buyer Pass paywall for everyone else.
 */

import type { ReactNode } from "react"

import { Skeleton } from "@/components/ui/skeleton"
import useAuth from "@/hooks/useAuth"
import { BuyerPassPaywall } from "./BuyerPassPaywall"

interface IProps {
  children: ReactNode
  /** Where Stripe should send the user back after paying */
  returnPath: string
  title?: string
}

function RequirePaidAccess(props: IProps) {
  const { children, returnPath, title } = props
  const { user } = useAuth()

  if (user === undefined) {
    return <Skeleton className="mx-auto h-96 w-full max-w-xl" />
  }
  if (user?.has_paid_access) {
    return <>{children}</>
  }
  return <BuyerPassPaywall returnPath={returnPath} title={title} />
}

export { RequirePaidAccess }
