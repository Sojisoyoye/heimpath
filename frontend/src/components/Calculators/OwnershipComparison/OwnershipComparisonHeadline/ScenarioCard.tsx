/**
 * Scenario Card
 * Key figures of one ownership scenario (private or GmbH).
 */

import { Check } from "lucide-react"
import type { ReactNode } from "react"
import { useTranslation } from "react-i18next"

import { cn, formatEur } from "@/common/utils"
import { PERCENT_FORMATTER } from "@/common/utils/formatters"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import { distributionTaxOf } from "../exitTaxes"
import type { IHeadlineScenario } from "./types"

/******************************************************************************
                              Types
******************************************************************************/

interface IProps {
  title: string
  icon: ReactNode
  scenario: IHeadlineScenario
  isWinner: boolean
}

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Scenario figures, highlighted when it wins. */
function ScenarioCard(props: Readonly<IProps>) {
  const { title, icon, scenario, isWinner } = props
  const { t } = useTranslation("ownership")

  return (
    <div
      className={cn(
        "space-y-3 rounded-lg border p-4",
        isWinner && "border-primary",
      )}
    >
      <div className="flex items-center gap-2 font-semibold">
        {icon}
        {title}
        {isWinner && (
          <Badge className="ml-auto">
            <Check aria-hidden="true" />
            {t("scenario.better")}
          </Badge>
        )}
      </div>
      <dl className="space-y-2 text-sm">
        <div className="flex justify-between">
          <dt className="text-muted-foreground">
            {t("scenario.effectiveTaxRate")}
          </dt>
          <dd className="font-medium">
            {PERCENT_FORMATTER.format(scenario.effectiveTaxRate)}
          </dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-muted-foreground">
            {t("scenario.totalNetRentalIncome")}
          </dt>
          <dd>{formatEur(scenario.totalNetRentalIncome)}</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-muted-foreground">
            {t("scenario.capitalGainsTax")}
          </dt>
          <dd>{formatEur(scenario.capitalGainsTax)}</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-muted-foreground">
            {t("scenario.distributionTax")}
          </dt>
          <dd>{formatEur(distributionTaxOf(scenario))}</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-muted-foreground">
            {t("scenario.netExitProceeds")}
          </dt>
          <dd>{formatEur(scenario.netExitProceeds)}</dd>
        </div>
        <Separator />
        <div className="flex justify-between text-base font-semibold">
          <dt>{t("scenario.totalWealth")}</dt>
          <dd>{formatEur(scenario.totalWealth)}</dd>
        </div>
      </dl>
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { ScenarioCard }
