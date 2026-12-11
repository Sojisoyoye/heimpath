/**
 * Sample Flat Note
 * Marks the try-before-buy demo: the numbers are the sample listing's, with
 * a way to start with your own apartment instead.
 */

import { useTranslation } from "react-i18next"

interface IProps {
  onLeave: () => void
}

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. One muted line above the demo's inputs or result. */
function SampleFlatNote(props: Readonly<IProps>) {
  const { onLeave } = props
  const { t } = useTranslation("evaluate")

  return (
    <p
      className="mx-auto mb-6 flex max-w-[760px] flex-wrap items-baseline gap-x-2 gap-y-1 rounded-md border bg-muted/40 px-4 py-2.5 text-sm text-muted-foreground"
      data-testid="sample-flat-note"
    >
      <span className="font-medium text-foreground">{t("sample.label")}</span>
      <span>{t("sample.note")}</span>
      <button
        type="button"
        onClick={onLeave}
        className="rounded-sm font-medium text-foreground underline decoration-foreground/30 underline-offset-4 hover:decoration-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
      >
        {t("sample.useOwn")}
      </button>
    </p>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { SampleFlatNote }
