/**
 * Quick-plan step guides
 * Per content_key: the one primary CTA and the "Learn more" content, which
 * reuses the detailed guides written for the phased (v2) journey.
 */

import type { ReactNode } from "react"
import { i18next } from "@/i18n"
import type { JourneyPublic, JourneyStep } from "@/models/journey"
import { BuyingCostsGuide } from "../StepContent/BuyingCostsGuide"
import { DueDiligenceAndOffer } from "../StepContent/DueDiligenceAndOffer"
import { FindAndEvaluateGuide } from "../StepContent/FindAndEvaluateGuide"
import { LoanCommitmentGuide } from "../StepContent/LoanCommitmentGuide"
import { NotaryAndContract } from "../StepContent/NotaryAndContract"
import { NotarySigningGuide } from "../StepContent/NotarySigningGuide"
import { OwnershipTransferGuide } from "../StepContent/OwnershipTransferGuide"
import { PaymentAndTransferTaxGuide } from "../StepContent/PaymentAndTransferTaxGuide"
import { ProofOfFundsGuide } from "../StepContent/ProofOfFundsGuide"
import { RegistrationAndInsurance } from "../StepContent/RegistrationAndInsurance"
import { SecureFinancing } from "../StepContent/SecureFinancing"

/******************************************************************************
                              Types
******************************************************************************/

interface IPlanCta {
  label: string
  to: string
  params?: Record<string, string>
  search?: Record<string, string | number>
}

interface IGuideProps {
  journey: JourneyPublic
  step: JourneyStep
}

/** Quiet text link to a related tool, shown when its feature is on. */
interface IRelatedLink {
  label: string
  to: string
}

interface IStepGuide {
  cta?: (journey: JourneyPublic) => IPlanCta
  /** A function so the labels follow the current language. */
  related?: () => readonly IRelatedLink[]
  learnMore: (props: IGuideProps) => ReactNode
}

/******************************************************************************
                              Functions
******************************************************************************/

/** "Evaluate an apartment" for apartments, "Evaluate a property" otherwise (matches the backend). */
function evaluateLabel(journey: JourneyPublic): string {
  return !journey.property_type || journey.property_type === "apartment"
    ? i18next.t("plan:guides.evaluateApartment")
    : i18next.t("plan:guides.evaluateProperty")
}

function isMortgage(journey: JourneyPublic): boolean {
  return journey.financing_type !== "cash"
}

/******************************************************************************
                              Constants
******************************************************************************/

const STEP_GUIDES: Record<string, IStepGuide> = {
  total_cost: {
    cta: (journey) => ({
      label: i18next.t("plan:guides.totalCost"),
      to: "/calculators",
      search: {
        tab: "costs",
        ...(journey.budget_euros
          ? { purchasePrice: journey.budget_euros }
          : {}),
        ...(journey.property_location
          ? { state: journey.property_location }
          : {}),
      },
    }),
    learnMore: ({ step }) => <BuyingCostsGuide step={step} />,
  },
  financing_ready: {
    cta: () => ({
      label: i18next.t("plan:guides.borrow"),
      to: "/calculators",
      search: { tab: "eligibility" },
    }),
    learnMore: ({ step }) => <SecureFinancing step={step} />,
  },
  funds_ready: {
    learnMore: ({ step }) => <ProofOfFundsGuide step={step} />,
  },
  find_and_evaluate: {
    cta: (journey) => ({
      label: evaluateLabel(journey),
      to: "/journeys/$journeyId/property-evaluation",
      params: { journeyId: journey.id },
    }),
    learnMore: ({ journey, step }) => (
      <FindAndEvaluateGuide journeyId={journey.id} stepId={step.id} />
    ),
  },
  paperwork_and_offer: {
    learnMore: ({ step }) => <DueDiligenceAndOffer step={step} />,
  },
  notary_contract: {
    related: () => [
      {
        label: i18next.t("stepGuides:related.explainContract"),
        to: "/contract-explainer",
      },
      {
        label: i18next.t("stepGuides:related.translateContract"),
        to: "/documents",
      },
    ],
    learnMore: ({ journey, step }) => (
      <>
        <NotaryAndContract step={step} />
        {isMortgage(journey) && <LoanCommitmentGuide step={step} />}
        <NotarySigningGuide step={step} />
      </>
    ),
  },
  payment_transfer: {
    learnMore: ({ step }) => <PaymentAndTransferTaxGuide step={step} />,
  },
  keys_registration: {
    learnMore: ({ step }) => (
      <>
        <OwnershipTransferGuide step={step} />
        <RegistrationAndInsurance step={step} />
      </>
    ),
  },
}

/******************************************************************************
                              Export
******************************************************************************/

export { STEP_GUIDES }
export type { IPlanCta, IRelatedLink, IStepGuide }
