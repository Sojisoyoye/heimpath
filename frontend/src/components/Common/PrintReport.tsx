/**
 * Print-only header and footer for pages saved as PDF with window.print()
 * (Anlage V summary, viewing checklist). They follow the calculator PDF
 * reports (Calculators/common/PdfHelpers.ts): the logo with the date, the
 * title, a muted meta line and a rule on top; a rule, the disclaimer and the
 * logo at the end. Hidden on screen. Page margins: @page in src/index.css.
 */

import type { ReactNode } from "react"

import { Logo } from "./Logo"

/******************************************************************************
                              Types
******************************************************************************/

interface IHeaderProps {
  title: string
  /** Muted line under the title, e.g. the address. */
  meta?: ReactNode
  /** Right of the logo, e.g. "Generated: 11.12.2026". */
  date: string
}

interface IFooterProps {
  /** Disclaimer lines, as in the PDF reports' footer. */
  children?: ReactNode
}

/******************************************************************************
                              Components
******************************************************************************/

/** Print-only report header: logo and date, title, meta line, rule. */
function PrintHeader(props: Readonly<IHeaderProps>) {
  const { title, meta, date } = props
  return (
    <div className="hidden print:block" data-testid="print-header">
      <div className="flex items-center justify-between">
        <Logo asLink={false} />
        <span className="text-[8.5pt] text-muted-foreground">{date}</span>
      </div>
      <h1 className="mt-6 text-[17pt] font-semibold leading-tight tracking-tight">
        {title}
      </h1>
      {meta && (
        <p className="mt-1.5 text-[9.5pt] text-muted-foreground">{meta}</p>
      )}
      <hr className="mt-4 border-input" />
    </div>
  )
}

/** Print-only report footer: rule, disclaimer, logo. */
function PrintFooter(props: Readonly<IFooterProps>) {
  return (
    <div
      className="hidden break-inside-avoid border-t border-input pt-3 print:block"
      data-testid="print-footer"
    >
      {props.children && (
        <div className="space-y-0.5 text-[7pt] leading-snug text-muted-foreground">
          {props.children}
        </div>
      )}
      {/* The logo at footer size: bar 1.5 × 6 units, as in Logo.tsx */}
      <span className="mt-3 flex items-center gap-[0.4em] text-[8.5pt]">
        <span
          aria-hidden="true"
          className="h-[1.2em] w-[0.3em] rounded-[0.1em] bg-primary [print-color-adjust:exact]"
        />
        <span className="font-semibold tracking-[-0.01em]">HeimPath</span>
      </span>
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { PrintFooter, PrintHeader }
