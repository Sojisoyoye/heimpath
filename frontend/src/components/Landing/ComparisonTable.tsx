import { Link } from "@tanstack/react-router"
import { ArrowRight, Check, User, X } from "lucide-react"
import { Fragment } from "react"
import { FEATURES } from "@/common/constants/features"
import {
  JOURNEY_SUMMARY,
  LAW_COUNT,
  STATES_LABEL,
} from "@/common/constants/marketing"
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
    feature: FEATURES.advancedCalculators
      ? "State-by-state tax comparison"
      : "Transfer tax for every state",
    diy: false,
    heimpath: STATES_LABEL,
  },
  {
    feature: "Legal explanations",
    diy: false,
    heimpath: `${LAW_COUNT} laws in plain English`,
  },
  {
    feature: "Property evaluation",
    diy: false,
    heimpath: "Cashflow, yield & costs",
  },
  {
    feature: "Step-by-step buying plan",
    diy: false,
    heimpath: JOURNEY_SUMMARY,
  },
  {
    // AfA is part of the full report's multi-year model (HeimPath Pass).
    feature: "AfA depreciation in the full report",
    diy: false,
    heimpath: true,
  },
  {
    feature: "Available 24/7",
    diy: true,
    heimpath: true,
  },
] as const

/******************************************************************************
                              Components
******************************************************************************/

/** Renders a boolean as a plain check or cross icon, or a string value as text. */
function CellValue(props: { value: string | boolean; muted?: boolean }) {
  const { value, muted } = props

  if (value === true) {
    return (
      <Check aria-label="Yes" role="img" className="h-5 w-5 text-primary" />
    )
  }
  if (value === false) {
    return <X aria-label="No" role="img" className="h-5 w-5 text-ink-3" />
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
  return (
    <section className="border-t py-20 md:py-28" id="compare">
      <div className="mx-auto max-w-4xl px-4 md:px-6">
        <AnimateIn>
          <div className="mx-auto mb-14 max-w-2xl text-center">
            <h2 className="text-3xl font-semibold tracking-tight text-balance text-foreground md:text-4xl">
              How HeimPath compares
            </h2>
            <p className="mt-4 text-muted-foreground">
              What you get when you check a German property yourself, or with
              HeimPath.
            </p>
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
                  DIY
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
                    {row.feature}
                  </div>
                  <div className="flex items-center justify-center border-t py-4">
                    <CellValue value={row.diy} muted />
                  </div>
                  <div className="flex items-center justify-center border-x border-t bg-card px-2 py-4 text-center">
                    <CellValue value={row.heimpath} />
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
                  Check a property for free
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
