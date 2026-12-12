/**
 * Privacy Policy Page
 * Public legal page — accessible without authentication
 * GDPR-compliant privacy policy for EU users
 *
 * The text lives in the `legal` translation namespace (privacy.*), one
 * object per section, so every language has the same sections.
 */

import { createFileRoute } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { DOCUMENT_RETENTION_DAYS } from "@/common/constants/dataRetention"
import { seoMeta } from "@/common/seo"
import {
  type ILegalSectionCopy,
  LegalBlocks,
  LegalPage,
  LegalSections,
} from "@/components/Common/LegalContent"
import { LegalSection } from "@/components/Common/LegalSection"
import { i18next } from "@/i18n"
import { IS_ANALYTICS_CONFIGURED } from "@/lib/analytics"
import { IS_TURNSTILE_CONFIGURED } from "@/lib/turnstile"

export const Route = createFileRoute("/privacy")({
  component: PrivacyPage,
  head: () => ({
    ...seoMeta({
      title: i18next.t("legal:privacy.meta.title"),
      description: i18next.t("legal:privacy.meta.description"),
      path: "/privacy",
    }),
  }),
})

/******************************************************************************
                              Types
******************************************************************************/

type Row = [service: string, purpose: string, data: string]

interface IProcessorsCopy {
  title: string
  intro: string
  columns: Row
  rows: Row[]
  turnstileRow: Row
  analyticsRow: Row
  anthropic: string
  anthropicProfessionals: string
  hosting: string
  hostingTurnstile: string
  hostingAnalytics: string
  transfers: string
}

interface ICookiesCopy {
  title: string
  essential: string
  analytics: string[]
  noTrackers: string
}

interface IPrivacyCopy {
  title: string
  controller: ILegalSectionCopy
  collected: ILegalSectionCopy
  basis: ILegalSectionCopy
  processors: IProcessorsCopy
  cookies: ICookiesCopy
  retention: ILegalSectionCopy
  shareLinks: ILegalSectionCopy
  emails: ILegalSectionCopy
  rights: ILegalSectionCopy
  complaint: ILegalSectionCopy
  changes: ILegalSectionCopy
  contact: ILegalSectionCopy
}

/******************************************************************************
                              Constants
******************************************************************************/

const LAST_UPDATED = "2026-12-12T12:00:00Z"

/******************************************************************************
                              Components
******************************************************************************/

/** One row of the processors table. */
function ProcessorRow(props: Readonly<{ row: Row }>) {
  const [service, purpose, data] = props.row
  return (
    <tr>
      <td className="py-2 pr-4">{service}</td>
      <td className="py-2 pr-4">{purpose}</td>
      <td className="py-2">{data}</td>
    </tr>
  )
}

/** Section 4: the processors table and international transfers. */
function ProcessorsSection(props: Readonly<{ copy: IProcessorsCopy }>) {
  const { copy } = props
  const [service, purpose, data] = copy.columns
  return (
    <LegalSection title={copy.title}>
      {/* TODO(founder): confirm a signed AVV/DPA exists with every
          processor below, and keep docs/compliance/ai-processing.md
          in sync. */}
      <p>{copy.intro}</p>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b text-left">
              <th
                scope="col"
                className="pb-2 pr-4 font-semibold text-foreground"
              >
                {service}
              </th>
              <th
                scope="col"
                className="pb-2 pr-4 font-semibold text-foreground"
              >
                {purpose}
              </th>
              <th scope="col" className="pb-2 font-semibold text-foreground">
                {data}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {copy.rows.map((row) => (
              <ProcessorRow key={row[0]} row={row} />
            ))}
            {IS_TURNSTILE_CONFIGURED && (
              <ProcessorRow row={copy.turnstileRow} />
            )}
            {IS_ANALYTICS_CONFIGURED && (
              <ProcessorRow row={copy.analyticsRow} />
            )}
          </tbody>
        </table>
      </div>
      <p>
        {copy.anthropic}
        {/* TODO(founder): once confirmed in writing, state whether
            customer content is excluded from model training, whether
            zero data retention is enabled for our API account, and the
            retention period on Anthropic's side. Do not publish these
            claims before they are verified. */}
      </p>
      {/* Pending the lawyer's review (task #323: machine translation of
          professionals' bios and reviews). */}
      <p>{copy.anthropicProfessionals}</p>
      <p>
        {copy.hosting}
        {IS_TURNSTILE_CONFIGURED && ` ${copy.hostingTurnstile}`}
        {IS_ANALYTICS_CONFIGURED && ` ${copy.hostingAnalytics}`}{" "}
        {copy.transfers}
        {/* TODO(founder): verify each provider's DPF certification and
            the Hetzner data centre location. */}
      </p>
    </LegalSection>
  )
}

/** Section 5: cookies and, when this build has analytics, Umami. */
function CookiesSection(props: Readonly<{ copy: ICookiesCopy }>) {
  const { copy } = props
  return (
    <LegalSection title={copy.title}>
      <p>{copy.essential}</p>
      {/* Rendered only when this build has analytics configured
          (VITE_UMAMI_*), so the policy matches what the site does.
          TODO(legal-review): confirm this section with counsel:
          - Art. 6(1)(f) GDPR as legal basis and the view that no
            consent is needed under §25 TDDDG. The script reads screen
            size and language and checks a localStorage opt-out flag
            ("umami.disabled"), but writes nothing.
          - Visitor hash: Umami hashes IP + user agent + a server salt.
            In Umami's source the salt rotates monthly by default;
            confirm the rotation Umami Cloud uses before publishing a
            period. Umami derives country, region and city from the IP
            and says it does not store the IP.
          - AVV/DPA with Umami Software, Inc. and the EU region. */}
      {IS_ANALYTICS_CONFIGURED && <LegalBlocks blocks={copy.analytics} />}
      <p>{copy.noTrackers}</p>
    </LegalSection>
  )
}

/** Default component. Privacy Policy page. */
function PrivacyPage() {
  const { t } = useTranslation("legal")
  const copy = t("privacy", {
    returnObjects: true,
    days: DOCUMENT_RETENTION_DAYS,
  }) as unknown as IPrivacyCopy

  return (
    <LegalPage title={copy.title} lastUpdated={LAST_UPDATED}>
      <LegalSections sections={[copy.controller, copy.collected, copy.basis]} />
      <ProcessorsSection copy={copy.processors} />
      <CookiesSection copy={copy.cookies} />
      <LegalSections
        sections={[
          copy.retention,
          copy.shareLinks,
          copy.emails,
          copy.rights,
          copy.complaint,
          copy.changes,
          copy.contact,
        ]}
      />
    </LegalPage>
  )
}
