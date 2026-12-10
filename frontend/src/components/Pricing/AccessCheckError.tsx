/**
 * Access Check Error
 * Shown by pass-gated screens when the current user (and so their plan)
 * could not be loaded, instead of an empty page (task #312).
 */

import { Button } from "@/components/ui/button"
import useAuth from "@/hooks/useAuth"

/** Default component. Error message with a retry button. */
function AccessCheckError() {
  const { refetchUser } = useAuth()

  return (
    <div
      className="flex flex-col items-center gap-4 py-16 text-center"
      data-testid="access-check-error"
      role="alert"
    >
      <p className="text-muted-foreground">
        We couldn't load your account. Check your connection and try again.
      </p>
      <Button variant="outline" onClick={() => void refetchUser()}>
        Try again
      </Button>
    </div>
  )
}

export { AccessCheckError }
