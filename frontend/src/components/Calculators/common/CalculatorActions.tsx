/**
 * Calculator Actions
 * The row under a calculator's inputs: the primary "Show my …" button and a
 * quiet "Start again".
 */

import { useTranslation } from "react-i18next"

import { Button } from "@/components/ui/button"

/******************************************************************************
                              Types
******************************************************************************/

interface IProps {
  /** Label of the primary button, e.g. "Show my total cost". */
  submitLabel: string
  onSubmit: () => void
  submitDisabled?: boolean
  onReset: () => void
}

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Primary submit and "Start again". */
function CalculatorActions(props: Readonly<IProps>) {
  const { submitLabel, onSubmit, submitDisabled, onReset } = props

  return (
    <div className="flex flex-wrap items-center gap-2 pt-2">
      <Button
        size="lg"
        className="px-5"
        onClick={onSubmit}
        disabled={submitDisabled}
        data-primary-cta=""
      >
        {submitLabel}
      </Button>
      <StartAgainButton onClick={onReset} />
    </div>
  )
}

/** Quiet "Start again" that clears the inputs. */
function StartAgainButton(props: Readonly<{ onClick: () => void }>) {
  const { t } = useTranslation("calculators")
  return (
    <Button
      variant="ghost"
      className="text-muted-foreground"
      onClick={props.onClick}
    >
      {t("common.startAgain")}
    </Button>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { CalculatorActions, StartAgainButton }
