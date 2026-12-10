/**
 * Open a saved calculation from a link (?saved=<id>), e.g. the "saved"
 * notification. Loads once on mount; a deleted or another account's record
 * leaves the calculator empty with a short note.
 */

import { useEffect, useRef, useState } from "react"

import { ApiError } from "@/client"

/******************************************************************************
                              Types
******************************************************************************/

/** "missing": deleted, another account's or a malformed id (404/422). */
export type SavedLinkStatus = "idle" | "loading" | "missing" | "failed"

/******************************************************************************
                              Hook
******************************************************************************/

/**
 * Fetch the record behind `savedId` once and hand it to `onLoaded`. Later
 * renders with new callbacks don't fetch again.
 */
function useSavedFromLink<T>(
  savedId: string | undefined,
  fetchRecord: (id: string) => Promise<T>,
  onLoaded: (record: T) => void,
): SavedLinkStatus {
  const [status, setStatus] = useState<SavedLinkStatus>(
    savedId ? "loading" : "idle",
  )
  // Latest callbacks, so the effect depends on the id alone.
  const fetchRef = useRef(fetchRecord)
  const onLoadedRef = useRef(onLoaded)
  fetchRef.current = fetchRecord
  onLoadedRef.current = onLoaded

  useEffect(() => {
    if (!savedId) return
    let cancelled = false
    setStatus("loading")
    fetchRef
      .current(savedId)
      .then((record) => {
        if (cancelled) return
        onLoadedRef.current(record)
        setStatus("idle")
      })
      .catch((err: unknown) => {
        if (cancelled) return
        const missing =
          err instanceof ApiError && (err.status === 404 || err.status === 422)
        setStatus(missing ? "missing" : "failed")
      })
    return () => {
      cancelled = true
    }
  }, [savedId])

  return status
}

/******************************************************************************
                              Components
******************************************************************************/

const NOTES: Partial<Record<SavedLinkStatus, string>> = {
  loading: "Opening your saved calculation…",
  missing: "That saved calculation no longer exists.",
  failed: "We could not open that saved calculation. Please try again later.",
}

/** One calm line about the linked record; nothing once it has loaded. */
function SavedLinkNote({ status }: Readonly<{ status: SavedLinkStatus }>) {
  const note = NOTES[status]
  if (!note) return null
  return (
    <output
      className="block text-sm text-muted-foreground"
      data-testid="saved-link-note"
    >
      {note}
    </output>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { SavedLinkNote, useSavedFromLink }
