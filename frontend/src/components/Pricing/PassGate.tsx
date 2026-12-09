/**
 * Pass Gate
 * Renders its children for users with paid access (pass, legacy subscription
 * or superuser) and the pass paywall for everyone else (task #312).
 */

import type { ReactNode } from "react"

import { hasPaidAccess } from "@/common/constants/passes"
import useAuth from "@/hooks/useAuth"
import { AccessCheckError } from "./AccessCheckError"
import { PassPaywall } from "./PassPaywall"

interface IProps {
  title: string
  description: string
  children: ReactNode
}

/** Default component. Paywall in place of a pass feature. */
function PassGate(props: IProps) {
  const { title, description, children } = props
  const { user, userError } = useAuth()

  if (user === undefined && userError) return <AccessCheckError />

  // Wait for the user so pass holders never see a paywall flash, and so the
  // gated page never fires requests the API would refuse.
  if (user === undefined) return null
  if (!hasPaidAccess(user)) {
    return <PassPaywall title={title} description={description} />
  }
  return <>{children}</>
}

export { PassGate }
