import { useEffect, useRef } from "react"

import type { AnalyticsEventName } from "@/common/constants/analyticsEvents"
import { type TrackArgs, track } from "@/lib/analytics"

/******************************************************************************
                              Hook
******************************************************************************/

/**
 * Track an analytics event once per mount, the first time `watched` differs
 * from its value on mount while `isReady` is true.
 *
 * For calculators that recompute live: the defaults (or inputs restored from
 * storage) shown on mount don't count, only a result after the user changed
 * something. Pass state that only changes on user input (e.g. a useState
 * value), not an object recreated on every render.
 */
function useTrackOnFirstChange<E extends AnalyticsEventName>(
  watched: unknown,
  isReady: boolean,
  event: E,
  ...args: TrackArgs<E>
) {
  const initialRef = useRef(watched)
  const hasTrackedRef = useRef(false)
  const eventRef = useRef({ event, args })
  eventRef.current = { event, args }

  useEffect(() => {
    if (hasTrackedRef.current || !isReady) return
    if (Object.is(watched, initialRef.current)) return
    hasTrackedRef.current = true
    track(eventRef.current.event, ...eventRef.current.args)
  }, [watched, isReady])
}

/******************************************************************************
                              Export
******************************************************************************/

export default useTrackOnFirstChange
