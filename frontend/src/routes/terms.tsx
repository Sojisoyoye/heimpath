/**
 * Terms of Service Page
 * Public legal page — accessible without authentication
 */

import { createFileRoute } from "@tanstack/react-router"
import { useTranslation } from "react-i18next"

import { SELLER_FALLBACK } from "@/common/constants/legalEntity"
import { formatPassPrice, PASS_FALLBACK } from "@/common/constants/passes"
import { seoMeta } from "@/common/seo"
import { passOffer, passTerm, passVatNote } from "@/common/utils/passCopy"
import {
  type ILegalSectionCopy,
  LegalPage,
  LegalSections,
} from "@/components/Common/LegalContent"
import { usePasses } from "@/hooks/queries/useSubscriptionQueries"
import { i18next } from "@/i18n"

export const Route = createFileRoute("/terms")({
  component: TermsPage,
  head: () => ({
    ...seoMeta({
      title: i18next.t("legal:terms.meta.title"),
      description: i18next.t("legal:terms.meta.description"),
      path: "/terms",
    }),
  }),
})

/******************************************************************************
                              Constants
******************************************************************************/

const LAST_UPDATED = "2026-12-09T12:00:00Z"

/******************************************************************************
                              Components
******************************************************************************/

/**
 * Default component. Terms of Service page.
 *
 * The text lives in the `legal` translation namespace (terms.sections).
 * Sections 1–12 in English are also emailed with every pass purchase
 * (backend/app/legal/terms.html, generated from locales/en/legal.json by
 * backend/scripts/sync_terms_snapshot.py; a backend test fails when they
 * differ). Price, VAT wording and seller details come from the API, the
 * same values the email uses; the constants are only the prerender fallback.
 *
 * TODO(legal-review): have a lawyer review section 5 and the withdrawal
 * form, the section 8 liability wording (consumer carve-outs) and the
 * section 11 venue (limited to merchants) before launch, and the German
 * translation of the whole page.
 */
function TermsPage() {
  const { t } = useTranslation("legal")
  const { data } = usePasses()
  const pass = data?.data[0] ?? PASS_FALLBACK
  const seller = data?.seller ?? SELLER_FALLBACK
  // Short form for the pro-rata example: "the €89 pass for 12 months".
  const examplePass = t("terms.example.pass", {
    price: formatPassPrice(pass.price_eur_cents),
    term: passTerm(pass.duration_months),
  })
  const examplePeriod = pass.duration_months
    ? t("terms.example.period", { count: pass.duration_months })
    : t("terms.example.periodLifetime")
  const sections = t("terms.sections", {
    returnObjects: true,
    offer: passOffer(pass),
    vatNote: passVatNote(pass.vat_note ?? undefined),
    examplePass,
    examplePeriod,
    sellerName: seller.name,
    sellerAddress: seller.address,
    sellerEmail: seller.email,
  }) as unknown as ILegalSectionCopy[]

  return (
    <LegalPage title={t("terms.title")} lastUpdated={LAST_UPDATED}>
      <LegalSections sections={sections} />
    </LegalPage>
  )
}
