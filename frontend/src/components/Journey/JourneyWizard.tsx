/**
 * Journey Wizard Component
 * Entry point for creating a journey. Buying goes straight to the one-screen
 * quick start; the rental wizard only appears when rental journeys are on.
 */

import { FEATURES } from "@/common/constants/features"
import { QuickStartForm } from "./QuickStartForm"
import { RentalWizard } from "./RentalWizard"

interface IProps {
  className?: string
}

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Picks the quick start or the rental wizard. */
function JourneyWizard(props: Readonly<IProps>) {
  const { className } = props

  if (!FEATURES.rentalJourney) {
    return <QuickStartForm className={className} />
  }
  return <RentalWizard className={className} />
}

/******************************************************************************
                              Export
******************************************************************************/

export { JourneyWizard }
