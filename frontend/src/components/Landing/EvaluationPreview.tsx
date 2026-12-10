/**
 * Evaluation Preview
 * A static example of the evaluation result for the landing hero: the meta
 * line, the verdict sentence, three key numbers and two "things to ask".
 * The figures are the Leipzig-Gohlis example from the approved mockup and
 * tests/evaluation-result.spec.ts, run through the result's own formatters
 * so the text matches what the product shows for the same inputs.
 */

import { cn, formatMoney } from "@/common/utils"
import {
  type FlagSeverity,
  severityTag,
} from "@/components/Calculators/PropertyEvaluationCalculator/result/severity"
import {
  buildVerdict,
  cashNeededNote,
  formatPercent,
} from "@/components/Calculators/PropertyEvaluationCalculator/result/verdict"
import { Logo } from "@/components/Common/Logo"
import { Badge } from "@/components/ui/badge"

/******************************************************************************
                              Constants
******************************************************************************/

// Inputs: 62 m², €189,000, €9.40/m² cold rent, €50 parking, Hausgeld €160
// passed on and €75 not, 80% loan at 3.6% with 2% repayment. Results as the
// backend returns them; the red flags (titles, asks and severities) are the
// ones it raises for these inputs.
const SAMPLE = {
  area: "Leipzig-Gohlis",
  squareMeters: 62,
  purchasePrice: 189_000,
  loanPercent: 80,
  cashNeeded: 57_777,
  monthlyAfterTax: -89.17,
  monthlyBeforeTax: -147.8,
  grossYield: 0.037,
  // (−147.80 + 705.60) × 12 over price plus buying costs (€208,977)
  netYield: 0.032,
  flagCount: 3,
  flags: [
    {
      code: "negative_cashflow",
      severity: "warning" as FlagSeverity,
      title: "You pay in every month",
      ask: "Can the price come down, can you put in more equity, or is the rent below market and likely to rise?",
    },
    {
      code: "high_price_factor",
      severity: "warning" as FlagSeverity,
      title: "Expensive compared with the rent",
      ask: "What justifies the price: location, condition, or expected rent rises?",
    },
  ],
} as const

const VERDICT = buildVerdict({
  purpose: "rent_out",
  monthlyAfterTax: SAMPLE.monthlyAfterTax,
  monthlyBeforeTax: SAMPLE.monthlyBeforeTax,
  monthlyOwnerCost: 0,
  monthlyRepayment: 0,
})

const META = `${SAMPLE.area} · ${SAMPLE.squareMeters} m² · ${formatMoney(SAMPLE.purchasePrice)}`

const KEY_NUMBERS = [
  {
    label: "Cash you need",
    value: formatMoney(SAMPLE.cashNeeded),
    note: cashNeededNote(SAMPLE.loanPercent, false),
    isLoss: false,
  },
  {
    label: "Per month, after tax",
    value: formatMoney(SAMPLE.monthlyAfterTax, { signed: true }),
    note: `${formatMoney(SAMPLE.monthlyBeforeTax, { signed: true })} before tax`,
    isLoss: true,
  },
  {
    label: "Gross yield",
    value: formatPercent(SAMPLE.grossYield),
    note: `Net ${formatPercent(SAMPLE.netYield)} incl. buying costs`,
    isLoss: false,
  },
] as const

/******************************************************************************
                              Components
******************************************************************************/

/** The verdict sentence, with the amount in muted red for a loss. */
function Verdict() {
  return (
    <p
      className="mt-1.5 text-[26px] font-semibold leading-[1.12] tracking-[-0.025em] sm:text-[30px]"
      data-testid="preview-verdict"
    >
      {VERDICT.lead}
      <span
        className={cn(
          "tabular-nums",
          VERDICT.tone === "loss" && "text-destructive",
        )}
      >
        {VERDICT.amount}
      </span>
      <span className="whitespace-nowrap">{VERDICT.tail}</span>
    </p>
  )
}

/** Three numbers in a hairline row, as under the real verdict. */
function KeyNumbers() {
  return (
    <dl className="mt-6 grid grid-cols-3 border-y">
      {KEY_NUMBERS.map((n, i) => (
        <div
          key={n.label}
          className={cn(
            "py-3.5 pr-2 sm:pr-3",
            i > 0 && "border-l pl-3 sm:pl-4",
          )}
        >
          <dt className="min-h-8 text-xs leading-4 text-ink-3 sm:min-h-0 sm:text-[13px] sm:leading-normal">
            {n.label}
          </dt>
          <dd
            className={cn(
              "mt-1 text-lg font-medium tabular-nums tracking-[-0.01em] sm:text-[22px]",
              n.isLoss && "text-destructive",
            )}
          >
            {n.value}
          </dd>
          <dd className="hidden text-xs text-ink-3 sm:block">{n.note}</dd>
        </div>
      ))}
    </dl>
  )
}

/**
 * Two of the numbered questions, with their severity tags, and a muted row for
 * the one the pass unlocks, so the count in the heading matches the list.
 */
function ThingsToAsk() {
  return (
    <div className="mt-6">
      <p className="text-[15px] font-semibold tracking-[-0.01em]">
        {SAMPLE.flagCount} things to ask before you make an offer
      </p>
      <ol className="mt-3">
        {SAMPLE.flags.map((flag, i) => {
          const tag = severityTag(flag.severity)
          return (
            <li
              key={flag.code}
              className="grid grid-cols-[20px_1fr] gap-x-2 border-t py-3 text-sm"
            >
              <span className="tabular-nums text-ink-3">{i + 1}</span>
              <p className="flex flex-wrap items-baseline gap-x-2 gap-y-1 font-medium">
                {flag.title}
                <Badge variant={tag.variant}>{tag.label}</Badge>
              </p>
              <p className="col-start-2 mt-1 text-[13px] leading-snug text-muted-foreground">
                <span className="font-medium text-foreground">Ask:</span>{" "}
                {flag.ask}
              </p>
            </li>
          )
        })}
        <li
          className="grid grid-cols-[20px_1fr] gap-x-2 border-t py-3 text-sm text-muted-foreground"
          data-testid="preview-more-flags"
        >
          <span className="tabular-nums text-ink-3">
            {SAMPLE.flags.length + 1}
          </span>
          <p>
            + {SAMPLE.flagCount - SAMPLE.flags.length} more with the HeimPath
            Pass
          </p>
        </li>
      </ol>
    </div>
  )
}

/** Default component. The example result, framed like the app. */
function EvaluationPreview() {
  return (
    <figure className="w-full" data-testid="hero-evaluation-preview">
      <div className="overflow-hidden rounded-lg border bg-card text-card-foreground">
        <div className="flex h-11 items-center justify-between border-b px-5">
          <span aria-hidden="true">
            <Logo variant="app" asLink={false} />
          </span>
          <Badge variant="outline">Example</Badge>
        </div>
        <div className="px-5 pt-5 pb-2 sm:px-7 sm:pt-7">
          <p className="text-sm text-muted-foreground">{META}</p>
          <Verdict />
          <p className="mt-3 text-sm leading-normal text-muted-foreground">
            {VERDICT.support}
          </p>
          <KeyNumbers />
          <ThingsToAsk />
        </div>
      </div>
      <figcaption className="mt-3 text-xs text-ink-3">
        Example result with sample figures. Yours uses the numbers you enter.
      </figcaption>
    </figure>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { EvaluationPreview }
