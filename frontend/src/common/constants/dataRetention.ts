/**
 * GDPR retention for uploaded documents.
 *
 * The number lives in dataRetention.json so a backend test can assert it
 * matches the DOCUMENT_RETENTION_DAYS default in backend/app/core/config.py.
 * Per-document expiry dates come from the API (`expiresAt`).
 *
 * The daily purge runs once a day, so deletion happens up to 24 hours after
 * the expiry date — the copy (documents:retentionNotice, documents:autoDelete)
 * must not promise an exact moment.
 */

import retention from "./dataRetention.json"

/******************************************************************************
                              Constants
******************************************************************************/

const DOCUMENT_RETENTION_DAYS: number = retention.documentRetentionDays

/******************************************************************************
                              Export
******************************************************************************/

export { DOCUMENT_RETENTION_DAYS }
