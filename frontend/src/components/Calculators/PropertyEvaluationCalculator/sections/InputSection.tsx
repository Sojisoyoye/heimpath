/**
 * Input Section
 * A plain titled group of evaluation inputs: a text title and a hairline
 * divider, no coloured header and no card (in-app UX redesign §4.6).
 */

import type { ReactNode } from "react"

import { cn } from "@/common/utils"

interface IProps {
  title: string
  description?: string
  children: ReactNode
  className?: string
}

interface ISummaryRow {
  label: string
  value: string
  strong?: boolean
}

/******************************************************************************
                              Components
******************************************************************************/

/** Computed figures under a group of inputs, as quiet hairline rows. */
function SummaryRows(props: { rows: ISummaryRow[]; className?: string }) {
  const { rows, className } = props
  return (
    <dl className={cn("tabular-nums border-t text-sm", className)}>
      {rows.map((row) => (
        <div
          key={row.label}
          className={cn(
            "flex justify-between gap-4 border-b py-2",
            row.strong
              ? "font-medium text-foreground"
              : "text-muted-foreground",
          )}
        >
          <dt>{row.label}</dt>
          <dd className="whitespace-nowrap text-right">{row.value}</dd>
        </div>
      ))}
    </dl>
  )
}

/** Default component. A titled group of inputs separated by a hairline. */
function InputSection(props: IProps) {
  const { title, description, children, className } = props
  return (
    <section className={cn("border-t pt-6", className)}>
      <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
      {description && (
        <p className="mt-0.5 text-sm text-muted-foreground">{description}</p>
      )}
      <div className="mt-4 space-y-3">{children}</div>
    </section>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { InputSection, SummaryRows }
export type { ISummaryRow }
