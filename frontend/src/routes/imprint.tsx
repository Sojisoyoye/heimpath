/**
 * Imprint (Impressum) Page
 * Legally required in Germany under §5 DDG (Digitale-Dienste-Gesetz)
 * Public legal page — accessible without authentication
 *
 * Company details are rendered from LEGAL_ENTITY
 * (@/common/constants/legalEntity). Replace its placeholders with real
 * company information before production launch.
 */

import { createFileRoute } from "@tanstack/react-router"

import { LEGAL_ENTITY } from "@/common/constants/legalEntity"
import { seoMeta } from "@/common/seo"
import { LegalSection } from "@/components/Common/LegalSection"
import { LandingFooter } from "@/components/Landing/LandingFooter"
import { LandingHeader } from "@/components/Landing/LandingHeader"

export const Route = createFileRoute("/imprint")({
  component: ImprintPage,
  head: () => ({
    ...seoMeta({
      title: "Imprint - HeimPath",
      description:
        "Impressum (Imprint) for HeimPath pursuant to §5 DDG. Company information, contact details, and legal notices.",
      path: "/imprint",
    }),
  }),
})

/******************************************************************************
                              Constants
******************************************************************************/

const LAST_UPDATED = "December 9, 2026"

const LINK_CLASS = "text-foreground underline underline-offset-4"

/******************************************************************************
                              Components
******************************************************************************/

/** Company name, address, contact, and representation details. */
function CompanyDetails() {
  const entity = LEGAL_ENTITY
  return (
    <>
      <LegalSection title="Company Information">
        <p>
          {entity.brandName}
          <br />
          {entity.legalName}
          <br />
          {entity.street}
          <br />
          {entity.postalCodeCity}, {entity.country}
        </p>
      </LegalSection>

      <LegalSection title="Contact">
        <p>
          Email:{" "}
          <a href={`mailto:${entity.email}`} className={LINK_CLASS}>
            {entity.email}
          </a>
          <br />
          Phone: {entity.phone}
        </p>
      </LegalSection>

      <LegalSection title="Represented by">
        <p>{entity.representative}</p>
      </LegalSection>

      {entity.registerNumber && (
        <LegalSection title="Register Entry">
          <p>
            Registration court: {entity.registerCourt}
            <br />
            Registration number: {entity.registerNumber}
          </p>
        </LegalSection>
      )}

      {entity.vatId && (
        <LegalSection title="VAT Identification Number">
          <p>
            VAT ID pursuant to &sect;27a Umsatzsteuergesetz:
            <br />
            {entity.vatId}
          </p>
        </LegalSection>
      )}

      <LegalSection title="Responsible for Content">
        <p>
          Responsible for content pursuant to &sect;18 Abs. 2 MStV:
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
  return (
    <div className="flex min-h-svh flex-col">
      <LandingHeader />
      <main className="flex-1">
        <div className="mx-auto max-w-3xl px-4 py-12 md:px-6">
          <h1 className="text-3xl font-bold tracking-tight">
            Imprint (Impressum)
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Information pursuant to &sect;5 DDG (Digitale-Dienste-Gesetz)
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            Last updated: {LAST_UPDATED}
          </p>

          <div className="mt-8 space-y-8">
            <CompanyDetails />

            <LegalSection title="Consumer Dispute Resolution">
              <p>
                We are neither obligated nor willing to participate in dispute
                resolution proceedings before a consumer arbitration board
                (&sect;36 VSBG).
              </p>
            </LegalSection>

            {/* TODO(legal-review): confirm with counsel — the hosting
                privileges and the no-general-monitoring rule moved from
                §§7–10 TMG into the DSA (Regulation (EU) 2022/2065). */}
            <LegalSection title="Liability for Content">
              <p>
                As a service provider, we are responsible for our own content on
                these pages in accordance with general laws. Pursuant to Art. 8
                of Regulation (EU) 2022/2065 (Digital Services Act), we are not
                obligated to monitor transmitted or stored third-party
                information or to investigate circumstances that indicate
                illegal activity; the liability exemptions of Art. 4 to 6 of the
                Digital Services Act apply to third-party information.
              </p>
              <p>
                Obligations to remove or block the use of information under
                general law remain unaffected. However, liability in this regard
                is only possible from the point in time at which we become aware
                of a specific infringement. Upon becoming aware of such
                violations, we will remove the content immediately.
              </p>
            </LegalSection>

            <LegalSection title="Liability for Links">
              <p>
                Our website contains links to external third-party websites over
                whose content we have no influence. We therefore cannot accept
                any liability for this third-party content. The respective
                provider or operator of the linked pages is always responsible
                for the content of the linked pages.
              </p>
              <p>
                The linked pages were checked for possible legal violations at
                the time of linking. Illegal content was not recognizable at the
                time of linking. Permanent monitoring of the content of the
                linked pages is not reasonable without concrete evidence of an
                infringement. Upon becoming aware of legal violations, we will
                remove such links immediately.
              </p>
            </LegalSection>

            <LegalSection title="Copyright">
              <p>
                The content and works on these pages created by the site
                operator are subject to German copyright law. Duplication,
                processing, distribution, and any form of commercialization of
                such material beyond the scope of copyright law require the
                prior written consent of the respective author or creator.
              </p>
            </LegalSection>
          </div>
        </div>
      </main>
      <LandingFooter />
    </div>
  )
}
