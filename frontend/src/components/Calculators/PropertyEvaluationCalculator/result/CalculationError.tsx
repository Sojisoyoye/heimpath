/**
 * Calculation Error
 * Shown in place of the result when the calculation request fails, so the
 * screen never waits on a skeleton forever. The numbers are kept.
 */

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
  const Heading = headingLevel === 1 ? "h1" : "h2"

  return (
    <div className="py-6" data-testid="evaluation-calc-error">
      <Heading
        ref={headingRef}
        tabIndex={-1}
        className="text-[28px] font-semibold leading-tight tracking-[-0.02em] outline-none"
      >
        We couldn't work out the result
      </Heading>
      <p className="mt-2 text-muted-foreground">
        Something went wrong on our side. Your numbers are kept, so you can try
        again.
      </p>
      <div className="mt-6 flex flex-wrap gap-2">
        <Button
          size="lg"
          className="px-5"
          onClick={onRetry}
          data-primary-cta=""
        >
          Try again
        </Button>
        <Button size="lg" variant="outline" className="px-4" onClick={onEdit}>
          Change the numbers
        </Button>
      </div>
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { CalculationError }
