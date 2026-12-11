/**
 * Evaluation Preview
 * A static example of the evaluation result for the landing hero: the meta
 * line, the verdict sentence, three key numbers and two "things to ask".
 * The figures are the shared sample listing (Leipzig-Gohlis, Saxony; see
 * sampleListing.ts) as the backend calculates it, run through the result's
 * own formatters so the text matches what the try-before-buy demo shows.
 */

import { Link } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { cn, formatMoney } from "@/common/utils"
import {
  type FlagSeverity,
  severityTag,
} from "@/components/Calculators/PropertyEvaluationCalculator/result/severity"
import type { EvaluateT } from "@/components/Calculators/PropertyEvaluationCalculator/result/translate"
import {
  buildVerdict,
  cashNeededNote,
  formatPercent,
  type IVerdict,
} from "@/components/Calculators/PropertyEvaluationCalculator/result/verdict"
import {
  SAMPLE_LISTING,
  SAMPLE_RESULT,
} from "@/components/Calculators/PropertyEvaluationCalculator/sampleListing"
import { Logo } from "@/components/Common/Logo"
import { Badge } from "@/components/ui/badge"

/******************************************************************************
                              Constants
******************************************************************************/

// The sample listing and its result are shared with the try-before-buy demo
// (/tools/roi-calculator?sample=1), so the preview and the demo show the same
// numbers. The red flags (titles, asks and severities) are the ones the
// backend raises for these inputs.
const SAMPLE = {
  area: SAMPLE_LISTING.address,
  squareMeters: SAMPLE_LISTING.squareMeters,
  purchasePrice: SAMPLE_LISTING.purchasePrice,
  loanPercent: SAMPLE_LISTING.loanPercent,
  ...SAMPLE_RESULT,
  flags: [
    {
      code: "negative_cashflow",
      severity: "warning" as FlagSeverity,
    },
    {
      code: "high_price_factor",
      severity: "warning" as FlagSeverity,
    },
  ],
} as const

/** The demo: the calculator opened with the sample listing. */
const DEMO_SEARCH = { sample: 1 } as const

/** Built at render time so the amounts follow the active language. */
function sampleVerdict(t: EvaluateT): IVerdict {
  return buildVerdict(
    {
      purpose: "rent_out",
      monthlyAfterTax: SAMPLE.monthlyAfterTax,
      monthlyBeforeTax: SAMPLE.monthlyBeforeTax,
      monthlyOwnerCost: 0,
      monthlyRepayment: 0,
    },
    t,
  )
}

/******************************************************************************
                              Components
******************************************************************************/

/** The verdict sentence, with the amount in muted red for a loss. */
function Verdict(props: Readonly<{ verdict: IVerdict }>) {
  const { verdict } = props
  return (
    <p
      className="mt-1.5 text-[26px] font-semibold leading-[1.12] tracking-[-0.025em] sm:text-[30px]"
      data-testid="preview-verdict"
    >
      {verdict.lead}
      <span
        className={cn(
          "tabular-nums",
          verdict.tone === "loss" && "text-destructive",
        )}
      >
        {verdict.amount}
      </span>
      <span className="whitespace-nowrap">{verdict.tail}</span>
    </p>
  )
}

/** Three numbers in a hairline row, as under the real verdict. */
function KeyNumbers() {
  const { t } = useTranslation("landing")
  const { t: te } = useTranslation("evaluate")
  const keyNumbers = [
    {
      label: t("preview.cashNeeded"),
      value: formatMoney(SAMPLE.cashNeeded),
      note: cashNeededNote(SAMPLE.loanPercent, false, te),
      isLoss: false,
    },
    {
      label: t("preview.monthlyAfterTax"),
      value: formatMoney(SAMPLE.monthlyAfterTax, { signed: true }),
      note: t("preview.beforeTax", {
        amount: formatMoney(SAMPLE.monthlyBeforeTax, { signed: true }),
      }),
      isLoss: true,
    },
    {
      label: t("preview.grossYield"),
      value: formatPercent(SAMPLE.grossYield),
      note: t("preview.netYield", {
        percent: formatPercent(SAMPLE.netYield),
      }),
      isLoss: false,
    },
  ]

  return (
    <dl className="mt-6 grid grid-cols-3 border-y">
      {keyNumbers.map((n, i) => (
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
            data-testid="preview-key-value"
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
  const { t } = useTranslation("landing")
  const { t: te } = useTranslation("evaluate")

  return (
    <div className="mt-6">
      <p className="text-[15px] font-semibold tracking-[-0.01em]">
        {t("preview.thingsToAsk", { n: SAMPLE.flagCount })}
      </p>
      <ol className="mt-3">
        {SAMPLE.flags.map((flag, i) => {
          const tag = severityTag(flag.severity, te)
          return (
            <li
              key={flag.code}
              className="grid grid-cols-[20px_1fr] gap-x-2 border-t py-3 text-sm"
            >
              <span className="tabular-nums text-ink-3">{i + 1}</span>
              <p className="flex flex-wrap items-baseline gap-x-2 gap-y-1 font-medium">
                {t(`preview.flags.${flag.code}.title`)}
                <Badge variant={tag.variant}>{tag.label}</Badge>
              </p>
              <p className="col-start-2 mt-1 text-[13px] leading-snug text-muted-foreground">
                <span className="font-medium text-foreground">
                  {t("preview.ask")}
                </span>{" "}
                {t(`preview.flags.${flag.code}.ask`)}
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
            {t("preview.moreWithPass", {
              n: SAMPLE.flagCount - SAMPLE.flags.length,
            })}
          </p>
        </li>
      </ol>
    </div>
  )
}

/**
 * Default component. The example result, framed like the app. The card opens
 * the same example in the calculator (the try-before-buy demo).
 */
function EvaluationPreview() {
  const { t } = useTranslation("landing")
  const { t: te } = useTranslation("evaluate")
  const verdict = sampleVerdict(te)
  const meta = `${SAMPLE.area} · ${SAMPLE.squareMeters} m² · ${formatMoney(SAMPLE.purchasePrice)}`

  return (
    <figure className="w-full" data-testid="hero-evaluation-preview">
      <Link
        to="/tools/roi-calculator"
        search={DEMO_SEARCH}
        aria-label={t("preview.openDemo")}
        className="block overflow-hidden rounded-lg border bg-card text-card-foreground transition-colors hover:border-foreground/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
      >
        <div className="flex h-11 items-center justify-between border-b px-5">
          <span aria-hidden="true">
            <Logo variant="app" asLink={false} />
          </span>
          <Badge variant="outline">{t("preview.example")}</Badge>
        </div>
        <div className="px-5 pt-5 pb-2 sm:px-7 sm:pt-7">
          <p className="text-sm text-muted-foreground">{meta}</p>
          <Verdict verdict={verdict} />
          <p className="mt-3 text-sm leading-normal text-muted-foreground">
            {verdict.support}
          </p>
          <KeyNumbers />
          <ThingsToAsk />
        </div>
      </Link>
      <figcaption className="mt-3 text-xs text-ink-3">
        {t("preview.caption")}
      </figcaption>
    </figure>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { DEMO_SEARCH, EvaluationPreview }
