# AI processing of uploaded documents — compliance record

Status: **template — to be completed by the founder** (Taskmaster #309, subtask 1).
Nothing below marked `TODO(founder)` has been verified yet. Do not cite this file as
evidence of compliance until every TODO is resolved and dated.

## What is processed

| Item | Detail |
|---|---|
| Data | Text extracted from user-uploaded PDFs (Kaufvertrag, Mietvertrag, Exposé, Grundbuchauszug, …). Typically contains names, addresses, ID numbers and bank details of buyers and sellers. |
| Purpose | Translation into English, clause detection, risk explanation, document-type analysis, contract explainer. |
| Processor | Anthropic PBC — Claude API (`LLM_MODEL` in `backend/app/core/config.py`; legacy `ANTHROPIC_MODEL` is still read). |
| Legal basis | Art. 6(1)(b) GDPR (performance of the contract with the user). |
| HeimPath retention | Stored file, extracted text and translation are deleted automatically `DOCUMENT_RETENTION_DAYS` (default 30) days after upload by the daily `purge-expired-documents` Celery beat job. Contract-explainer PDFs are not stored; the resulting analysis is kept until account deletion. |

## Machine translation of professionals' bios and reviews (task #323)

| Item | Detail |
|---|---|
| Data | Bios of professionals in the directory and the review comments users write about them. Reviews are free text and may mention people. |
| Purpose | Showing them in the reader's language (English or German), next to the unchanged original. |
| Processor | Anthropic PBC — Claude API (`TRANSLATION_MODEL` in `backend/app/core/config.py`). |
| When | The first time a reader in the other language opens a profile; each text is sent once per language and text version. |
| HeimPath retention | Translations are cached in the `content_translation` table, keyed by a hash of the source text, and deleted with the professional. A professional's own German bio (`description_de`) is never sent. |
| Status | Privacy policy sentence added (section 4); TODO(founder): lawyer review. |

## To confirm with Anthropic

- [ ] TODO(founder): Data Processing Addendum (DPA / AVV under Art. 28 GDPR) accepted for the
      HeimPath API organisation — date accepted and where the signed copy is stored.
- [ ] TODO(founder): Customer content is not used for model training under the commercial terms
      that apply to our account — link to the clause and the version date.
- [ ] TODO(founder): Zero Data Retention (ZDR) status — requested? granted? If not, the standard
      retention period for API inputs/outputs on Anthropic's side.
- [ ] TODO(founder): Processing locations (regions) for API requests, and whether EU data
      residency is available/enabled.
- [ ] TODO(founder): Transfer mechanism to the US — EU–US Data Privacy Framework certification
      (check the DPF list) and/or Standard Contractual Clauses in the DPA.
- [ ] TODO(founder): Current sub-processor list and how changes are notified.

## Other processors that receive document data

| Processor | Role | To confirm |
|---|---|---|
| Hetzner Online GmbH | Hosts backend, database and stored uploads | TODO(founder): AVV signed; data centre location |
| Sentry | Error monitoring | Request bodies, cookies and local variables are disabled and scrubbed in `backend/app/core/sentry.py`. TODO(founder): AVV/DPA and region |

## Engineering safeguards (in code)

- Automatic deletion: `backend/app/services/document_retention_service.py`, scheduled in
  `backend/app/worker.py`; health visible at `GET /api/v1/admin/jobs/health`
  (`document_retention_purge`).
- No document text or filenames in logs; AI parse failures log only the response length.
- Sentry: `send_default_pii=False`, `max_request_body_size="never"`,
  `include_local_variables=False`, plus a `before_send` scrubber.
- Users see the expiry date on each document and a retention notice on upload.

## Review log

| Date | Reviewer | Notes |
|---|---|---|
| TODO(founder) | | |
