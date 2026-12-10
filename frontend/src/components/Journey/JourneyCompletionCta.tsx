/**
 * Journey Completion CTA
 * Celebratory card with "Add to Portfolio" action shown when ownership phase is complete
 */

import { Building2, Loader2, PartyPopper } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { useAddToPortfolio } from "./usePlanActions"

interface IProps {
  journeyId: string
}

/******************************************************************************
                              Components
******************************************************************************/

function JourneyCompletionCta(props: Readonly<IProps>) {
  const { journeyId } = props
  const { t } = useTranslation("plan")
  const { addToPortfolio, isPending } = useAddToPortfolio()

  return (
    <Card>
      <CardContent className="flex flex-col items-center gap-4 py-6 text-center sm:flex-row sm:text-left">
        <PartyPopper
          aria-hidden="true"
          className="h-5 w-5 shrink-0 text-primary"
        />
        <div className="min-w-0 flex-1">
          <h3 className="text-lg font-semibold">
            {t("portfolio.journeyComplete")}
          </h3>
          <p className="mt-1 text-sm text-muted-foreground">
            {t("portfolio.journeyCompleteBody")}
          </p>
        </div>
        <Button
          onClick={() => addToPortfolio(journeyId)}
          disabled={isPending}
          className="shrink-0"
        >
          {isPending ? (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          ) : (
            <Building2 className="mr-2 h-4 w-4" />
          )}
          {t("portfolio.add")}
        </Button>
      </CardContent>
    </Card>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { JourneyCompletionCta }
