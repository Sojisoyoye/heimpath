/**
 * Notice shown before a user uploads or pastes a document for AI processing:
 * the RDG/StBerG disclaimer plus where the text goes and how long it is kept
 * (GDPR Art. 13), with a link to the privacy policy.
 */

import { Link } from "@tanstack/react-router"

import { AI_PROCESSING_NOTICE } from "@/common/constants/dataRetention"
import { LegalDisclaimer } from "@/components/Common/LegalDisclaimer"

interface IProps {
  /** Retention sentence for this flow. */
  retentionNotice: string
  className?: string
}

/** Default component. Pre-upload legal and data-retention notice. */
function PreUploadNotice(props: Readonly<IProps>) {
  const { retentionNotice, className } = props
  return (
    <LegalDisclaimer variant="legal" layout="compact" className={className}>
      <p data-testid="pre-upload-retention">
        {AI_PROCESSING_NOTICE} {retentionNotice}{" "}
        <Link
          to="/privacy"
          className="underline underline-offset-2 hover:text-foreground"
        >
          Privacy policy
        </Link>
      </p>
    </LegalDisclaimer>
  )
}

export { PreUploadNotice }
