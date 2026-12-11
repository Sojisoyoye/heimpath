import { createFileRoute } from "@tanstack/react-router"
import { Check } from "lucide-react"
import { useTranslation } from "react-i18next"
import { seoMeta } from "@/common/seo"
import { PAGE_TITLE_CLASS } from "@/common/styles/typography"
import { LeadMagnetOffer } from "@/components/LeadMagnet/LeadMagnetOffer"
import { i18next } from "@/i18n"

/******************************************************************************
                              Route
******************************************************************************/

export const Route = createFileRoute("/_public/checklist/")({
  component: ChecklistPage,
  head: () =>
    seoMeta({
      title: i18next.t("guides:checklist.metaTitle"),
      description: i18next.t("guides:checklist.metaDescription"),
      path: "/checklist",
    }),
})

/******************************************************************************
                              Components
******************************************************************************/

function ChecklistPage() {
  const { t } = useTranslation("guides")
  const inside: string[] = t("checklist.inside", { returnObjects: true })

  return (
    <div className="mx-auto grid max-w-5xl gap-10 py-4 md:grid-cols-2 md:items-start">
      <div className="space-y-5">
        <h1 className={PAGE_TITLE_CLASS}>{t("checklist.title")}</h1>
        <p className="text-lg text-muted-foreground">
          {t("checklist.subtitle")}
        </p>
        <ul className="space-y-2">
          {inside.map((item) => (
            <li key={item} className="flex items-start gap-2">
              <Check className="mt-1 h-4 w-4 shrink-0" aria-hidden />
              <span>{item}</span>
            </li>
          ))}
        </ul>
        <p className="text-sm text-muted-foreground">{t("checklist.asOf")}</p>
      </div>
      <LeadMagnetOffer source="checklist_page" />
    </div>
  )
}
