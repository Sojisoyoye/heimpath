/**
 * Calculation Error
 * Shown in place of the result when the calculation request fails, so the
 * screen never waits on a skeleton forever. The numbers are kept.
 */

import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"

interface IProps {
  headingLevel?: 1 | 2
  headingRef?: (element: HTMLHeadingElement | null) => void
  onRetry: () => void
  onEdit: () => void
}

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. A short message, "Try again" and "Change the numbers". */
function CalculationError(props: IProps) {
  const { headingLevel = 1, headingRef, onRetry, onEdit } = props
  const { t } = useTranslation("evaluate")
  const Heading = headingLevel === 1 ? "h1" : "h2"

  return (
    <div className="py-6" data-testid="evaluation-calc-error">
      <Heading
        ref={headingRef}
        tabIndex={-1}
        className="text-[28px] font-semibold leading-tight tracking-[-0.02em] outline-none"
      >
        {t("result.calcError.heading")}
      </Heading>
      <p className="mt-2 text-muted-foreground">{t("result.calcError.body")}</p>
      <div className="mt-6 flex flex-wrap gap-2">
        <Button
          size="lg"
          className="px-5"
          onClick={onRetry}
          data-primary-cta=""
        >
          {t("result.calcError.retry")}
        </Button>
        <Button size="lg" variant="outline" className="px-4" onClick={onEdit}>
          {t("actions.edit")}
        </Button>
      </div>
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { CalculationError }
