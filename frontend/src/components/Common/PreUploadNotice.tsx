/**
 * Notice shown before a user uploads or pastes a document for AI processing:
 * the RDG/StBerG disclaimer plus where the text goes and how long it is kept
 * (GDPR Art. 13), with a link to the privacy policy.
 */

import { Link } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { LegalDisclaimer } from "@/components/Common/LegalDisclaimer"

interface IProps {
  /** Retention sentence for this flow. */
  retentionNotice: string
  className?: string
}

/** Default component. Pre-upload legal and data-retention notice. */
function PreUploadNotice(props: Readonly<IProps>) {
  const { retentionNotice, className } = props
  const { t } = useTranslation("disclaimer")
  return (
    <LegalDisclaimer variant="legal" layout="compact" className={className}>
      <p data-testid="pre-upload-retention">
        {t("aiProcessing")} {retentionNotice}{" "}
        <Link
          to="/privacy"
          className="underline underline-offset-2 hover:text-foreground"
        >
          {t("privacyLink")}
        </Link>
      </p>
    </LegalDisclaimer>
  )
}

export { PreUploadNotice }
