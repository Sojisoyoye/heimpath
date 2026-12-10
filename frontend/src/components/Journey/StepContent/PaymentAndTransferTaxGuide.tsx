/**
 * Payment and Transfer Tax Step Content
 * Guidance on settling Grunderwerbsteuer and the purchase price payment
 */

import type { JourneyStep } from "@/models/journey"
import { GuideCards } from "./GuideCards"

interface IProps {
  step: JourneyStep
}

/******************************************************************************
                              Components
******************************************************************************/

function PaymentAndTransferTaxGuide(_props: Readonly<IProps>) {
  return <GuideCards guide="paymentAndTransferTaxGuide" />
}

/******************************************************************************
                              Export
******************************************************************************/

export { PaymentAndTransferTaxGuide }
