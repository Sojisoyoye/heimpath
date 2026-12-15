/**
 * Imprint (Impressum) Page
 * Legally required in Germany under §5 DDG (Digitale-Dienste-Gesetz)
 * Public legal page — accessible without authentication
 *
 * Company details are rendered from LEGAL_ENTITY
 * (@/common/constants/legalEntity). Replace its placeholders with real
 * company information before production launch. The labels and the other
 * sections live in the `legal` translation namespace (imprint.*).
 */

import { createFileRoute } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { LEGAL_ENTITY } from "@/common/constants/legalEntity"
import { seoMeta } from "@/common/seo"
import {
  type ILegalSectionCopy,
  LegalPage,
  LegalSections,
} from "@/components/Common/LegalContent"
import { LegalSection } from "@/components/Common/LegalSection"
import { getLocale, i18next } from "@/i18n"
import { publicPath } from "@/i18n/routing"

export const Route = createFileRoute("/imprint")({
  component: ImprintPage,
  head: () => ({
    ...seoMeta({
      title: i18next.t("legal:imprint.meta.title"),
      description: i18next.t("legal:imprint.meta.description"),
      path: "/imprint",
    }),
  }),
})

/******************************************************************************
                              Constants
******************************************************************************/

const LAST_UPDATED = "2026-12-09T12:00:00Z"

const LINK_CLASS = "text-foreground underline underline-offset-4"

/** The imprint's text-only sections, in order. */
const IMPRINT_SECTIONS = [
  "disputes",
  "liabilityContent",
  "liabilityLinks",
  "copyright",
] as const

/******************************************************************************
                              Components
******************************************************************************/

/** Company name, address, contact, and representation details. */
function CompanyDetails() {
  const { t } = useTranslation("legal")
  const entity = LEGAL_ENTITY
  const country =
    entity.country === "Germany" ? t("imprint.company.germany") : entity.country
  return (
    <>
      <LegalSection title={t("imprint.company.title")}>
        <p>
          {entity.brandName}
          <br />
          {entity.legalName}
          <br />
          {entity.street}
          <br />
          {entity.postalCodeCity}, {country}
        </p>
      </LegalSection>

      <LegalSection title={t("imprint.contact.title")}>
        <p>
          {t("imprint.contact.email")}{" "}
          <a href={`mailto:${entity.email}`} className={LINK_CLASS}>
            {entity.email}
          </a>
          {entity.phone && (
            <>
              <br />
              {t("imprint.contact.phone")} {entity.phone}
            </>
          )}
          {entity.contactFormPath && (
            <>
              <br />
              {t("imprint.contact.form")}{" "}
              <a
                href={publicPath(entity.contactFormPath, getLocale())}
                className={LINK_CLASS}
              >
                {t("contactPage.title")}
              </a>
            </>
          )}
        </p>
      </LegalSection>

      <LegalSection title={t("imprint.representative")}>
        <p>{entity.representative}</p>
      </LegalSection>

      {(entity.registerCourt || entity.registerNumber) && (
        <LegalSection title={t("imprint.register.title")}>
          <p>
            {entity.registerCourt && (
              <>
                {t("imprint.register.court")} {entity.registerCourt}
              </>
            )}
            {entity.registerCourt && entity.registerNumber && <br />}
            {entity.registerNumber && (
              <>
                {t("imprint.register.number")} {entity.registerNumber}
              </>
            )}
          </p>
        </LegalSection>
      )}

      {entity.vatId && (
        <LegalSection title={t("imprint.vat.title")}>
          <p>
            {t("imprint.vat.label")}
            <br />
            {entity.vatId}
          </p>
        </LegalSection>
      )}

      <LegalSection title={t("imprint.editorial.title")}>
        <p>
          {t("imprint.editorial.label")}
          <br />
          {entity.editorialResponsibleName}
          <br />
          {entity.editorialResponsibleAddress}
        </p>
      </LegalSection>
    </>
  )
}

/** Default component. Imprint (Impressum) page. */
function ImprintPage() {
  const { t } = useTranslation("legal")
  const sections = IMPRINT_SECTIONS.map(
    (key) =>
      t(`imprint.${key}`, {
        returnObjects: true,
      }) as unknown as ILegalSectionCopy,
  )

  return (
    <LegalPage
      title={t("imprint.title")}
      subtitle={t("imprint.subtitle")}
      lastUpdated={LAST_UPDATED}
    >
      <CompanyDetails />
      {/* TODO(legal-review): confirm with counsel — the hosting
          privileges and the no-general-monitoring rule moved from
          §§7–10 TMG into the DSA (Regulation (EU) 2022/2065). */}
      <LegalSections sections={sections} />
    </LegalPage>
  )
}
