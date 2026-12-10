/**
 * Sticky Result Bar
 * Mobile only: the result and the save button stay in reach. A spacer of the
 * bar's height ends the result so the bar never covers the last content, and
 * the bar steps aside once the page end (footer) scrolls into view.
 * The app shell's mobile tab bar sets --app-tab-bar-height; the bar sits on
 * top of it and the spacer reserves both heights.
 */

import { useEffect, useRef, useState } from "react"

import { cn } from "@/common/utils"
import { Button } from "@/components/ui/button"

interface IProps {
  /** "−€89/mo" */
  value: string
  caption: string
  isLoss: boolean
  saveLabel: string
  onSave: () => void
  saveDisabled: boolean
  /** Teal for pass users; outline when the unlock button is the primary. */
  isPrimary: boolean
}

/******************************************************************************
                              Components
******************************************************************************/

/** Default component. The bar plus the spacer that reserves its height. */
function StickyResultBar(props: IProps) {
  const { value, caption, isLoss, saveLabel, onSave, saveDisabled, isPrimary } =
    props
  const sentinelRef = useRef<HTMLDivElement>(null)
  const [atEnd, setAtEnd] = useState(false)

  useEffect(() => {
    const sentinel = sentinelRef.current
    if (!sentinel || typeof IntersectionObserver === "undefined") return
    const observer = new IntersectionObserver(([entry]) =>
      setAtEnd(entry.isIntersecting),
    )
    observer.observe(sentinel)
    return () => observer.disconnect()
  }, [])

  return (
    <>
      {/* Tab bar + the bar: 48px button + 2×10px padding + 1px border */}
      <div
        aria-hidden="true"
        className="h-[calc(var(--app-tab-bar-height,0px)_+_69px_+_env(safe-area-inset-bottom))] sm:hidden"
        data-testid="sticky-bar-spacer"
      />
      {/*
        The document is the scroll container: while the bar is on the page,
        keyboard focus scrolled into view stays clear of the bar and the tab
        bar (WCAG 2.4.11).
      */}
      <div
        ref={sentinelRef}
        aria-hidden="true"
        className="h-px max-sm:[html:has(&)]:[scroll-padding-bottom:calc(var(--app-tab-bar-height,0px)_+_69px_+_env(safe-area-inset-bottom))] sm:hidden"
      />
      <div
        className={cn(
          "fixed inset-x-0 bottom-[var(--app-tab-bar-height,0px)] z-30 flex items-center gap-2 border-t bg-background/95 px-4 pt-2.5 pb-[max(10px,env(safe-area-inset-bottom))] backdrop-blur sm:hidden",
          atEnd && "invisible",
        )}
        data-testid="mobile-result-bar"
        data-at-end={atEnd ? "true" : "false"}
      >
        <p className="flex-1 text-[13px] leading-tight text-ink-3">
          <span
            className={cn(
              "tabular-nums block text-base font-semibold",
              isLoss ? "text-destructive" : "text-foreground",
            )}
          >
            {value}
          </span>
          {caption}
        </p>
        <Button
          size="lg"
          variant={isPrimary ? "default" : "outline"}
          className="h-12 px-5 text-[15px]"
          onClick={onSave}
          disabled={saveDisabled}
          data-primary-cta={isPrimary ? "" : undefined}
        >
          {saveLabel}
        </Button>
      </div>
    </>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { StickyResultBar }
