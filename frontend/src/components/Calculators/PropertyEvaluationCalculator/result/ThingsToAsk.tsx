/**
 * Things To Ask
 * The rule-based red flags as numbered questions to ask before an offer:
 * an outlined severity tag, the explanation and an "Ask:" line. No coloured
 * panels; red only for high risk.
 */

import { useTranslation } from "react-i18next"

import { Badge } from "@/components/ui/badge"
import { getLocale } from "@/i18n/locales"
import type { RedFlag } from "../types"
import { localizeFlag } from "./flagCopy"
import { severityTag } from "./severity"
import type { EvaluateT } from "./translate"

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
function headingFor(count: number, t: EvaluateT): string {
  return count === 0 ? t("ask.nothing") : t("ask.heading", { count })
}

/******************************************************************************
                              Components
******************************************************************************/

/** One numbered question. */
function FlagItem(props: { flag: RedFlag; index: number }) {
  const { index } = props
  const { t } = useTranslation("evaluate")
  const flag = localizeFlag(props.flag, t, getLocale())
  const tag = severityTag(flag.severity, t)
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
        <span className="font-medium">{t("ask.askLabel")}</span> {flag.ask}
      </p>
    </li>
  )
}

/** Default component. Numbered questions, or an all-clear note. */
function ThingsToAsk(props: IProps) {
  const { flags, hiddenCount = 0 } = props
  const { t } = useTranslation("evaluate")
  const total = flags.length + hiddenCount

  return (
    <section className="mt-12 sm:mt-14" data-testid="red-flags-card">
      <h2 className="text-xl font-semibold tracking-[-0.01em]">
        {headingFor(total, t)}
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">
        {total === 0 ? t("ask.subtitleNothing") : t("ask.subtitle")}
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
