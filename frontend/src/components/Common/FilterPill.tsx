/**
 * Filter Pill
 * Toggle chip for list filters. The selected pill is ink, never teal, so the
 * one teal accent on a screen stays free for the next action.
 */

import type { ComponentProps } from "react"

import { cn } from "@/common/utils"

interface IProps extends Omit<ComponentProps<"button">, "type"> {
  selected: boolean
  /** Optional item count, shown after the label. */
  count?: number
}

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. Pressed-state filter chip. */
function FilterPill(props: Readonly<IProps>) {
  const { selected, count, className, children, ...rest } = props

  return (
    <button
      type="button"
      aria-pressed={selected}
      className={cn(
        "inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
        selected
          ? "border-foreground bg-foreground text-background"
          : "border-border text-muted-foreground hover:border-foreground/40 hover:text-foreground",
        className,
      )}
      {...rest}
    >
      {children}
      {count !== undefined && (
        <span
          className={cn(
            "tabular-nums",
            selected ? "text-background/70" : "text-ink-3",
          )}
        >
          {count}
        </span>
      )}
    </button>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { FilterPill }
export default FilterPill
