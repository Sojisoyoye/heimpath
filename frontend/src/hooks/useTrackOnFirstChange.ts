import { useCallback, useEffect, useRef } from "react"

import type { AnalyticsEventName } from "@/common/constants/analyticsEvents"
import { type TrackArgs, track } from "@/lib/analytics"

/******************************************************************************
                              Hook
******************************************************************************/

/**
 * Track an analytics event once per mount, the first time `watched` differs
 * from its baseline while `isReady` is true.
 *
 * The baseline is the value on mount (defaults or inputs restored from
 * storage). Pass state that only the user changes (e.g. form inputs), never
 * query data or an object recreated on every render. Before changing that
 * state programmatically (reset, loading a saved item, an import), call the
 * returned `setBaseline(next)` so the change doesn't count as a user edit.
 */
function useTrackOnFirstChange<E extends AnalyticsEventName>(
  watched: unknown,
  isReady: boolean,
  event: E,
  ...args: TrackArgs<E>
) {
  const baselineRef = useRef(watched)
  const hasTrackedRef = useRef(false)
  const eventRef = useRef({ event, args })
  eventRef.current = { event, args }

  useEffect(() => {
    if (hasTrackedRef.current || !isReady) return
    if (Object.is(watched, baselineRef.current)) return
    hasTrackedRef.current = true
    track(eventRef.current.event, ...eventRef.current.args)
  }, [watched, isReady])

  return useCallback((next: unknown) => {
    baselineRef.current = next
  }, [])
}

/******************************************************************************
                              Export
******************************************************************************/

export default useTrackOnFirstChange
