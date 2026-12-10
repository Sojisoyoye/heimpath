/**
 * Calculator Layout
 * The one frame every calculator sits in, modelled on the property
 * evaluation: an optional breadcrumb, a sentence-case title with one line of
 * description, then one centred column of plain sections separated by
 * hairlines. No cards, no icons on headings, no tinted boxes.
 */

import { Info } from "lucide-react"
import { createContext, type ReactNode, useContext } from "react"

import { cn } from "@/common/utils"

/******************************************************************************
                              Types
******************************************************************************/

type CalculatorWidth = "default" | "wide" | "full"

interface ILayoutProps {
  /** The page title. Leave it out when the calculator renders its own. */
  title?: string
  /** One sentence under the title, in the customer's words. */
  description?: ReactNode
  /** Trail above the title, e.g. "Calculators / Hidden costs". */
  breadcrumb?: ReactNode
  /**
   * Column width: 640px (default), 760px (results with tables) or the full
   * page (the flag-only calculators with their own two-column layouts).
   */
  width?: CalculatorWidth
  headingLevel?: 1 | 2
  /** Content after the calculator, e.g. the legal disclaimer. */
  footer?: ReactNode
  children: ReactNode
  className?: string
}

interface ISectionProps {
  title: string
  description?: ReactNode
  children: ReactNode
  className?: string
  /** Leave out the top hairline (the first section under the title). */
  flush?: boolean
  "data-testid"?: string
}

interface IResultRow {
  label: ReactNode
  value: ReactNode
  /** Small muted line under the label. */
  hint?: ReactNode
  /** Totals: ink and medium weight. */
  strong?: boolean
  /** Only for real losses and risks. */
  tone?: "loss"
}

/******************************************************************************
                              Constants
******************************************************************************/

const WIDTH_CLASS: Record<CalculatorWidth, string> = {
  default: "max-w-[640px]",
  wide: "max-w-[760px]",
  full: "max-w-none",
}

/** Heading level for section titles; a page can nest calculators deeper. */
const CalculatorHeadingContext = createContext<2 | 3>(2)

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Centred calculator column with title and breadcrumb. */
function CalculatorLayout(props: Readonly<ILayoutProps>) {
  const {
    title,
    description,
    breadcrumb,
    width = "default",
    headingLevel = 1,
    footer,
    children,
    className,
  } = props
  const Heading = headingLevel === 1 ? "h1" : "h2"

  return (
    <div
      className={cn("mx-auto w-full min-w-0", WIDTH_CLASS[width], className)}
      data-testid="calculator-layout"
    >
      {breadcrumb}
      {title && (
        <header className="mb-8">
          <Heading className="text-[28px] font-semibold leading-tight tracking-[-0.02em] sm:text-[32px]">
            {title}
          </Heading>
          {description && (
            <p className="mt-1 text-muted-foreground">{description}</p>
          )}
        </header>
      )}
      <CalculatorHeadingContext.Provider value={headingLevel === 1 ? 2 : 3}>
        {children}
      </CalculatorHeadingContext.Provider>
      {footer && <div className="mt-12">{footer}</div>}
    </div>
  )
}

/** Sets the section heading level for a calculator nested under an h2. */
function CalculatorHeadingLevel(
  props: Readonly<{ level: 2 | 3; children: ReactNode }>,
) {
  return (
    <CalculatorHeadingContext.Provider value={props.level}>
      {props.children}
    </CalculatorHeadingContext.Provider>
  )
}

/** A titled group separated by a hairline: no card, no icon. */
function CalculatorSection(props: Readonly<ISectionProps>) {
  const { title, description, children, className, flush } = props
  const level = useContext(CalculatorHeadingContext)
  const Heading = level === 2 ? "h2" : "h3"
  const SubHeading = level === 2 ? "h3" : "h4"

  return (
    <section
      className={cn(!flush && "border-t pt-6", className)}
      data-testid={props["data-testid"]}
    >
      <Heading className="text-lg font-semibold tracking-tight">
        {title}
      </Heading>
      {description && (
        <p className="mt-0.5 text-sm text-muted-foreground">{description}</p>
      )}
      <CalculatorSubHeadingContext.Provider value={SubHeading}>
        <div className="mt-4 space-y-4">{children}</div>
      </CalculatorSubHeadingContext.Provider>
    </section>
  )
}

const CalculatorSubHeadingContext = createContext<"h3" | "h4">("h3")

/** Ink sub-heading inside a section. */
function CalculatorSubheading(
  props: Readonly<{ children: ReactNode; className?: string }>,
) {
  const Tag = useContext(CalculatorSubHeadingContext)
  return (
    <Tag className={cn("text-base font-semibold", props.className)}>
      {props.children}
    </Tag>
  )
}

/** The one-sentence empty state of a result area. */
function CalculatorEmptyState(props: Readonly<{ children: ReactNode }>) {
  return (
    <p
      className="text-sm text-muted-foreground"
      data-testid="calculator-empty-state"
    >
      {props.children}
    </p>
  )
}

/** The main figure of a result: muted label, large ink number. */
function KeyFigure(
  props: Readonly<{
    label: ReactNode
    value: ReactNode
    hint?: ReactNode
    tone?: "loss"
    "data-testid"?: string
  }>,
) {
  const { label, value, hint, tone } = props
  return (
    <div data-testid={props["data-testid"]}>
      <p className="text-sm text-muted-foreground">{label}</p>
      <p
        className={cn(
          "mt-1 text-[32px] font-semibold leading-tight tracking-[-0.02em] tabular-nums",
          tone === "loss" && "text-destructive",
        )}
      >
        {value}
      </p>
      {hint && <p className="mt-1 text-sm text-muted-foreground">{hint}</p>}
    </div>
  )
}

interface IKeyNumber {
  label: string
  value: ReactNode
  note?: ReactNode
  /** Only for real losses and risks. */
  isLoss?: boolean
}

/**
 * The key numbers of a result as a hairline strip, as under the evaluation's
 * verdict: two columns on phones, up to four on wider screens.
 */
function KeyNumberStrip(
  props: Readonly<{ numbers: IKeyNumber[]; "data-testid"?: string }>,
) {
  const { numbers } = props
  const wide = numbers.length >= 4
  return (
    <dl
      className={cn(
        "grid grid-cols-2 border-y",
        wide ? "sm:grid-cols-4" : numbers.length === 3 && "sm:grid-cols-3",
      )}
      data-testid={props["data-testid"]}
    >
      {numbers.map((n, i) => (
        <div
          key={n.label}
          className={cn(
            "min-w-0 py-3.5 pr-3 sm:py-[18px] sm:pr-4",
            // Phones: two columns, a hairline between and under the first row
            i % 2 === 1 && "border-l pl-3.5 sm:pl-4",
            i >= 2 && "border-t",
            // Wider: one row, a hairline between each number
            wide && i >= 2 && "sm:border-t-0",
            wide && i === 2 && "sm:border-l sm:pl-4",
            numbers.length === 3 &&
              i === 2 &&
              "sm:border-t-0 sm:border-l sm:pl-4",
          )}
        >
          <dt className="text-[13px] text-ink-3">{n.label}</dt>
          <dd
            className={cn(
              "mt-1 text-[22px] font-medium tracking-[-0.01em] tabular-nums sm:text-2xl",
              n.isLoss && "text-destructive",
            )}
          >
            {n.value}
          </dd>
          {n.note && <dd className="text-[13px] text-ink-3">{n.note}</dd>}
        </div>
      ))}
    </dl>
  )
}

/** Labelled figures as hairline rows, numbers right-aligned. */
function ResultRows(
  props: Readonly<{ rows: IResultRow[]; className?: string }>,
) {
  const { rows, className } = props
  return (
    <dl className={cn("border-t text-sm tabular-nums", className)}>
      {rows.map((row, i) => (
        <div
          // Labels can be nodes; the index keeps keys stable per render.
          key={typeof row.label === "string" ? row.label : i}
          className={cn(
            "flex items-baseline justify-between gap-4 border-b py-2.5",
            row.strong && "font-medium",
          )}
        >
          <dt className="min-w-0">
            <span className={cn(!row.strong && "text-muted-foreground")}>
              {row.label}
            </span>
            {row.hint && (
              <span className="block text-xs text-muted-foreground">
                {row.hint}
              </span>
            )}
          </dt>
          <dd
            className={cn(
              "whitespace-nowrap text-right text-foreground",
              row.tone === "loss" && "text-destructive",
            )}
          >
            {row.value}
          </dd>
        </div>
      ))}
    </dl>
  )
}

/** Neutral note: no box, ink text, optional muted info icon. */
function CalculatorNote(
  props: Readonly<{
    children: ReactNode
    icon?: boolean
    className?: string
  }>,
) {
  const { children, icon = true, className } = props
  return (
    <div
      role="note"
      className={cn("flex gap-2.5 text-sm text-foreground", className)}
    >
      {icon && (
        <Info
          aria-hidden="true"
          className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground"
        />
      )}
      <div className="min-w-0 space-y-1">{children}</div>
    </div>
  )
}

/** Plain bulleted list in ink, for tips, documents and next steps. */
function CalculatorList(
  props: Readonly<{ items: ReactNode[]; className?: string }>,
) {
  return (
    <ul className={cn("list-disc space-y-1.5 pl-5 text-sm", props.className)}>
      {props.items.map((item, i) => (
        <li key={typeof item === "string" ? item : i}>{item}</li>
      ))}
    </ul>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export type { CalculatorWidth, IKeyNumber, IResultRow }
export {
  CalculatorEmptyState,
  CalculatorHeadingLevel,
  CalculatorLayout,
  CalculatorList,
  CalculatorNote,
  CalculatorSection,
  CalculatorSubheading,
  KeyFigure,
  KeyNumberStrip,
  ResultRows,
}
