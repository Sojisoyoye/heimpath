/**
 * MetricCard
 * Shared metric display used across calculator components: a muted label
 * and an ink figure on a hairline. No tinted fills; red only for "danger".
 */

import { cn } from "@/common/utils"

interface IProps {
  label: string
  value: string
  description?: string
  /** Kept for callers; only "danger" changes the look (red figure). */
  variant?: "default" | "success" | "warning" | "danger"
}

/******************************************************************************
                              Components
******************************************************************************/

/** Metric display: label, figure, optional note. */
function MetricCard(props: Readonly<IProps>) {
  const { label, value, description, variant = "default" } = props

  return (
    <div className="border-t py-3">
      <p className="text-[13px] text-ink-3">{label}</p>
      <p
        className={cn(
          "mt-1 text-2xl font-medium tracking-[-0.01em] tabular-nums",
          variant === "danger" && "text-destructive",
        )}
      >
        {value}
      </p>
      {description && (
        <p className="mt-1 text-xs text-muted-foreground">{description}</p>
      )}
    </div>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { MetricCard }
