/**
 * Secure Financing Step Content
 * Three-tab financing guide: finances check → pre-approval → offer comparison.
 * Only renders substantive content for mortgage or mixed financing journeys.
 */

import { useTranslation } from "react-i18next"

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import type { JourneyStep } from "@/models/journey"
import { useJourneyContext } from "../JourneyContext"
import { FinanceCheck } from "./FinanceCheck"
import { GuideCards } from "./GuideCards"
import { MortgageComparison } from "./MortgageComparison"
import { MortgagePreapproval } from "./MortgagePreapproval"

interface IProps {
  step: JourneyStep
}

/******************************************************************************
                              Components
******************************************************************************/

/** Shown for cash buyers in place of the full mortgage guide. */
function CashBuyerNotice() {
  return <GuideCards guide="secureFinancing" />
}

/** Three-tab mortgage guide: check finances, get pre-approved, compare offers. */
function SecureFinancing(props: Readonly<IProps>) {
  const { step } = props
  const { journey } = useJourneyContext()
  const { t } = useTranslation("stepGuides")

  if (journey.financing_type === "cash") {
    return <CashBuyerNotice />
  }

  return (
    <Tabs defaultValue="check">
      <TabsList className="grid w-full grid-cols-3">
        <TabsTrigger value="check">
          {t("secureFinancing.tabs.check")}
        </TabsTrigger>
        <TabsTrigger value="preapproval">
          {t("secureFinancing.tabs.preapproval")}
        </TabsTrigger>
        <TabsTrigger value="compare">
          {t("secureFinancing.tabs.compare")}
        </TabsTrigger>
      </TabsList>
      <TabsContent value="check" className="mt-4">
        <FinanceCheck step={step} />
      </TabsContent>
      <TabsContent value="preapproval" className="mt-4">
        <MortgagePreapproval step={step} />
      </TabsContent>
      <TabsContent value="compare" className="mt-4">
        <MortgageComparison step={step} />
      </TabsContent>
    </Tabs>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { SecureFinancing }
