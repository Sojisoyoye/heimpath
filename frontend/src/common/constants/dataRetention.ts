/**
 * GDPR retention for uploaded documents.
 *
 * The number lives in dataRetention.json so a backend test can assert it
 * matches the DOCUMENT_RETENTION_DAYS default in backend/app/core/config.py.
 * Per-document expiry dates come from the API (`expiresAt`).
 */

import retention from "./dataRetention.json"

/******************************************************************************
                              Constants
******************************************************************************/

const DOCUMENT_RETENTION_DAYS: number = retention.documentRetentionDays

// The daily purge runs once a day, so deletion happens up to 24 hours after
// the expiry date — the copy must not promise an exact moment.
const DOCUMENT_RETENTION_NOTICE = `Uploaded documents are deleted automatically about ${DOCUMENT_RETENTION_DAYS} days after upload.`

// Contract Explainer keeps no file or pasted text, only the resulting analysis.
const CONTRACT_ANALYSIS_RETENTION_NOTICE = `The PDF or pasted text is not stored after the analysis. The analysis itself is deleted automatically about ${DOCUMENT_RETENTION_DAYS} days after it is created.`

/** Shown before any upload: where the text goes for AI processing. */
const AI_PROCESSING_NOTICE =
  "The text is sent to our AI processor (Anthropic) only to produce your translation or analysis."

const EXPIRY_DATE_FORMAT: Intl.DateTimeFormatOptions = {
  year: "numeric",
  month: "short",
  day: "numeric",
}

/******************************************************************************
                              Functions
******************************************************************************/

/**
 * Format a document's automatic-deletion window,
 * e.g. "Deleted automatically within 24 hours after Jan 8, 2027".
 */
function formatAutoDeleteLabel(expiresAt: string): string {
  const date = new Date(expiresAt).toLocaleDateString(
    "en-US",
    EXPIRY_DATE_FORMAT,
  )
  return `Deleted automatically within 24 hours after ${date}`
}

/******************************************************************************
                              Export
******************************************************************************/

export {
  AI_PROCESSING_NOTICE,
  CONTRACT_ANALYSIS_RETENTION_NOTICE,
  DOCUMENT_RETENTION_DAYS,
  DOCUMENT_RETENTION_NOTICE,
  formatAutoDeleteLabel,
}
