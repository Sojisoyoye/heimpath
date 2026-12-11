/**
 * Shared Signup Copy
 * Message copy and the sign-up call to action for shared pages whose feature
 * needs an account (contract explainer, document translation). Both
 * namespaces hold the same `shared.*` keys.
 */

import { Link } from "@tanstack/react-router"
import { ArrowRight } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"
import { SharedResultCta } from "./SharedResultCta"
import type {
  ISharedResultMessageCopy,
  SharedResultMessageStatus,
} from "./types"

/******************************************************************************
                              Types
******************************************************************************/

type SignupNamespace = "contract" | "documents"

interface IProps {
  namespace: SignupNamespace
}

/******************************************************************************
                              Constants
******************************************************************************/

const SIGNUP_PATH = "/signup"

/******************************************************************************
                              Functions
******************************************************************************/

/** Message copy for the not-found, unavailable and error states. */
function useSharedMessageCopy(
  namespace: SignupNamespace,
): Record<SharedResultMessageStatus, ISharedResultMessageCopy> {
  const { t } = useTranslation(namespace)
  return {
    "not-found": {
      heading: t("shared.notFoundHeading"),
      message: t("shared.notFoundMessage"),
    },
    unavailable: {
      heading: t("shared.unavailableHeading"),
      message: t("shared.unavailableMessage"),
    },
    error: {
      heading: t("shared.errorHeading"),
      message: t("shared.errorMessage"),
    },
  }
}

/******************************************************************************
                              Components
******************************************************************************/

/** Call to action: create an account to use the feature yourself. */
function SharedSignupCta(props: Readonly<IProps>) {
  const { t } = useTranslation(props.namespace)
  return (
    <SharedResultCta
      heading={t("shared.ctaHeading")}
      description={t("shared.ctaDescription")}
      action={
        <Button asChild size="lg">
          <Link to={SIGNUP_PATH}>
            {t("shared.ctaLabel")}
            <ArrowRight aria-hidden="true" className="ml-2 h-4 w-4" />
          </Link>
        </Button>
      }
    />
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { SharedSignupCta, useSharedMessageCopy }
