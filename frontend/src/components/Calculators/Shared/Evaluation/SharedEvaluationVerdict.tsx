/**
 * Shared Evaluation Verdict
 * One-glance verdict card at the top of a shared property evaluation:
 * a plain-language headline and three before-tax figures. The sign and the
 * words carry the meaning; no colour coding.
 */

import { TrendingDown, TrendingUp } from "lucide-react"
import { useTranslation } from "react-i18next"

import { Card, CardContent } from "@/components/ui/card"
import type { PropertyEvaluationPublic } from "@/models/propertyEvaluation"
import { evaluationVerdict } from "./evaluationVerdict"

/******************************************************************************
                              Types
******************************************************************************/

interface IProps {
  evaluation: PropertyEvaluationPublic
}

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Verdict headline and key figures. */
function SharedEvaluationVerdict(props: Readonly<IProps>) {
  const { t } = useTranslation("calculators")
  const verdict = evaluationVerdict(t, props.evaluation)
  const Icon = verdict.isNegative ? TrendingDown : TrendingUp

  return (
    <section
      aria-labelledby="shared-verdict-heading"
      data-testid="shared-verdict"
    >
      <Card className="border-2 border-primary/30">
        <CardContent className="space-y-5 pt-6">
          <div className="flex items-start gap-3">
            <Icon
              aria-hidden="true"
              className="mt-0.5 size-5 shrink-0 text-primary"
            />
            <div>
              <p className="text-sm font-medium text-primary">
                {t("sharedEvaluation.verdict.label")}
              </p>
              <h2
                id="shared-verdict-heading"
                className="text-xl font-bold leading-snug sm:text-2xl"
              >
                {verdict.headline}
              </h2>
            </div>
          </div>
          <dl className="grid gap-3 sm:grid-cols-3">
            {verdict.figures.map((figure) => (
              <div key={figure.label} className="rounded-lg border p-3">
                <dt className="text-xs text-muted-foreground">
                  {figure.label}
                </dt>
                <dd className="text-lg font-semibold tabular-nums">
                  {figure.value}
                </dd>
              </div>
            ))}
          </dl>
        </CardContent>
      </Card>
    </section>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { SharedEvaluationVerdict }
