/**
 * Find And Evaluate Guide Step Content
 * Tabbed guidance for searching and evaluating German properties
 */

import { useTranslation } from "react-i18next"

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { useShowGuideActions } from "./GuideActionsContext"
import { GuideCards, SearchPortals } from "./GuideCards"
import { PropertyEvaluationSummary } from "./PropertyEvaluationSummary"

interface IProps {
  journeyId: string
  stepId: string
}

/******************************************************************************
                              Constants
******************************************************************************/

const BUYING_PORTALS = ["immoscout24", "immowelt", "kleinanzeigen"] as const

/******************************************************************************
                              Components
******************************************************************************/

/** Search and evaluation advice (no embedded tools). */
function FindContent() {
  return (
    <div className="space-y-4">
      <GuideCards
        guide="findAndEvaluateGuide"
        only={["findingPropertiesGermany"]}
      >
        <SearchPortals portals={BUYING_PORTALS} />
      </GuideCards>
      <GuideCards
        guide="findAndEvaluateGuide"
        only={["evaluatingProperties"]}
      />
    </div>
  )
}

function FindAndEvaluateGuide(props: Readonly<IProps>) {
  const { journeyId, stepId } = props
  const { t } = useTranslation("stepGuides")
  const showActions = useShowGuideActions()

  if (!showActions) {
    return <FindContent />
  }

  return (
    <Tabs defaultValue="find">
      <TabsList className="grid w-full grid-cols-2">
        <TabsTrigger value="find">
          {t("findAndEvaluateGuide.tabs.find")}
        </TabsTrigger>
        <TabsTrigger value="evaluate">
          {t("findAndEvaluateGuide.tabs.evaluate")}
        </TabsTrigger>
      </TabsList>
      <TabsContent value="find" className="mt-4">
        <FindContent />
      </TabsContent>
      <TabsContent value="evaluate" className="mt-4">
        <PropertyEvaluationSummary journeyId={journeyId} stepId={stepId} />
      </TabsContent>
    </Tabs>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { FindAndEvaluateGuide }
