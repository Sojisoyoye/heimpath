/**
 * Things To Ask
 * The rule-based red flags as numbered questions to ask before an offer:
 * an outlined severity tag, the explanation and an "Ask:" line. No coloured
 * panels; red only for high risk.
 */

import { Badge } from "@/components/ui/badge"
import type { RedFlag } from "../types"
import { severityTag } from "./severity"

interface IProps {
  flags: RedFlag[]
  /**
   * Flags left out without the pass (task #312); the top one is shown and
   * the unlock section lists the rest.
   */
  hiddenCount?: number
}

/******************************************************************************
                              Functions
******************************************************************************/

/** "3 things to ask before you make an offer". */
function headingFor(count: number): string {
  if (count === 0) return "Nothing stands out in the numbers"
  if (count === 1) return "1 thing to ask before you make an offer"
  return `${count} things to ask before you make an offer`
}

/******************************************************************************
                              Components
******************************************************************************/

/** One numbered question. */
function FlagItem(props: { flag: RedFlag; index: number }) {
  const { flag, index } = props
  const tag = severityTag(flag.severity)
  return (
    <li
      className="grid grid-cols-[28px_1fr] gap-x-3 gap-y-1 border-t py-[18px] last:border-b"
      data-testid={`red-flag-${flag.code}`}
    >
      <span className="tabular-nums pt-px text-sm text-ink-3">{index + 1}</span>
      <p className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1 font-semibold">
        {flag.title}
        <Badge
          variant={tag.variant}
          data-severity={flag.severity}
          data-testid="severity-tag"
        >
          {tag.label}
        </Badge>
      </p>
      <p className="col-start-2 text-muted-foreground">{flag.detail}</p>
      <p className="col-start-2 mt-1 text-sm">
        <span className="font-medium">Ask:</span> {flag.ask}
      </p>
    </li>
  )
}

/** Default component. Numbered questions, or an all-clear note. */
function ThingsToAsk(props: IProps) {
  const { flags, hiddenCount = 0 } = props
  const total = flags.length + hiddenCount

  return (
    <section className="mt-12 sm:mt-14" data-testid="red-flags-card">
      <h2 className="text-xl font-semibold tracking-[-0.01em]">
        {headingFor(total)}
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">
        {total === 0
          ? "Still read the exposé, the owners' meeting minutes and the energy certificate before you commit."
          : "Checked against the numbers you entered and state averages."}
      </p>
      {flags.length > 0 && (
        <ol className="mt-5">
          {flags.map((flag, i) => (
            <FlagItem key={flag.code} flag={flag} index={i} />
          ))}
        </ol>
      )}
    </section>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { ThingsToAsk }
