import { Link } from "@tanstack/react-router"
import { ArrowRight, Check, User, X } from "lucide-react"
import { Fragment } from "react"
import { useTranslation } from "react-i18next"
import { FEATURES } from "@/common/constants/features"
import {
  formatRange,
  JOURNEY_STEP_RANGE,
  LAW_COUNT,
  STATE_COUNT,
} from "@/common/constants/marketing"
import { inEnglishNotes } from "@/common/constants/translatedContent"
import { Logo } from "@/components/Common/Logo"
import { AnimateIn } from "./AnimateIn"

/******************************************************************************
                              Constants
******************************************************************************/

// Objective, like-for-like features only (UWG §6). Every number comes from
// marketing.json, which names its source. There is no broker column: what a
// broker offers varies and we have no sourced, dated value to compare with.
const ROWS = [
  {
    // Side-by-side comparison is an advanced calculator; the MVP Hidden
    // Costs calculator still covers every state's transfer tax rate.
    feature: FEATURES.advancedCalculators ? "taxComparison" : "transferTax",
    diy: false,
    heimpath: "allStates",
  },
  { feature: "legal", diy: false, heimpath: "laws" },
  { feature: "evaluation", diy: false, heimpath: "evaluationValue" },
  { feature: "plan", diy: false, heimpath: "steps" },
  // AfA is part of the full report's multi-year model (HeimPath Pass).
  { feature: "afa", diy: false, heimpath: true },
  { feature: "available", diy: true, heimpath: true },
] as const

/** Values for the row texts, from marketing.json. */
const ROW_VALUES = {
  states: STATE_COUNT,
  laws: LAW_COUNT,
  range: formatRange(JOURNEY_STEP_RANGE),
}

/******************************************************************************
                              Components
******************************************************************************/

/** Renders a boolean as a plain check or cross icon, or a string value as text. */
function CellValue(props: { value: string | boolean; muted?: boolean }) {
  const { value, muted } = props
  const { t } = useTranslation("landing")

  if (value === true) {
    return (
      <Check
        aria-label={t("compare.yes")}
        role="img"
        className="h-5 w-5 text-primary"
      />
    )
  }
  if (value === false) {
    return (
      <X
        aria-label={t("compare.no")}
        role="img"
        className="h-5 w-5 text-ink-3"
      />
    )
  }
  return (
    <span
      className={
        muted
          ? "text-xs text-muted-foreground"
          : "text-xs font-medium text-foreground"
      }
    >
      {value}
    </span>
  )
}

/** Default component. Feature-comparison grid: DIY vs. HeimPath. */
function ComparisonTable() {
  const { t } = useTranslation("landing")

  return (
    <section className="border-t py-20 md:py-28" id="compare">
      <div className="mx-auto max-w-4xl px-4 md:px-6">
        <AnimateIn>
          <div className="mx-auto mb-14 max-w-2xl text-center">
            <h2 className="text-3xl font-semibold tracking-tight text-balance text-foreground md:text-4xl">
              {t("compare.heading")}
            </h2>
            <p className="mt-4 text-muted-foreground">{t("compare.intro")}</p>
          </div>
        </AnimateIn>

        <AnimateIn>
          <div className="overflow-x-auto">
            <div className="grid grid-cols-[1.4fr_0.6fr_1fr] sm:grid-cols-[1.5fr_0.85fr_1fr]">
              {/* Header row */}
              <div />
              <div className="flex flex-col items-center gap-2 px-2 pb-6">
                <User className="h-6 w-6 text-muted-foreground" />
                <span className="text-xs font-medium text-muted-foreground">
                  {t("compare.diy")}
                </span>
              </div>
              <div className="flex flex-col items-center gap-2 rounded-t-lg border border-b-0 bg-card px-2 pt-4 pb-6">
                <Logo variant="icon" asLink={false} className="h-7 w-7" />
                <span className="text-xs font-semibold text-foreground">
                  HeimPath
                </span>
              </div>

              {/* Feature rows */}
              {ROWS.map((row) => (
                <Fragment key={row.feature}>
                  <div className="flex items-center border-t py-4 pr-3 text-sm font-medium">
                    {t(`compare.rows.${row.feature}`)}
                  </div>
                  <div className="flex items-center justify-center border-t py-4">
                    <CellValue value={row.diy} muted />
                  </div>
                  <div className="flex items-center justify-center border-x border-t bg-card px-2 py-4 text-center">
                    <CellValue
                      value={
                        typeof row.heimpath === "string"
                          ? t(`compare.rows.${row.heimpath}`, {
                              ...ROW_VALUES,
                              ...inEnglishNotes(),
                            })
                          : row.heimpath
                      }
                    />
                  </div>
                </Fragment>
              ))}

              {/* CTA row: a text link, so the table adds no second button. */}
              <div />
              <div />
              <div className="flex justify-center rounded-b-lg border-x border-b bg-card px-4 pt-2 pb-6">
                <Link
                  to="/tools/roi-calculator"
                  className="inline-flex items-center gap-1 text-center text-sm rounded-sm font-medium text-foreground underline decoration-foreground/30 underline-offset-4 hover:decoration-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                >
                  {t("actions.checkFree")}
                  <ArrowRight
                    aria-hidden="true"
                    className="hidden h-3.5 w-3.5 shrink-0 sm:block"
                  />
                </Link>
              </div>
            </div>
          </div>
        </AnimateIn>
      </div>
    </section>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { ComparisonTable }
