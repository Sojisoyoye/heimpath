import { createFileRoute } from "@tanstack/react-router"
import { Check } from "lucide-react"
import { seoMeta } from "@/common/seo"
import { PAGE_TITLE_CLASS } from "@/common/styles/typography"
import { LeadMagnetOffer } from "@/components/LeadMagnet/LeadMagnetOffer"

/******************************************************************************
                              Route
******************************************************************************/

export const Route = createFileRoute("/_public/checklist/")({
  component: ChecklistPage,
  head: () =>
    seoMeta({
      title: "2026 Expat Checklist for Buying Property in Germany - HeimPath",
      description:
        "A free two-page checklist for buying a flat in Germany as an expat: budget and buying costs, documents to request, viewing checks, the notary and what happens after signing.",
      path: "/checklist",
    }),
})

/******************************************************************************
                              Constants
******************************************************************************/

const INSIDE = [
  "Your real budget: price plus 5.5–12% buying costs, with a worked example",
  "The documents to request before you make an offer, and what to look for in them",
  "Viewing checks for damp, heating, windows and the state of the building",
  "Mortgage questions that matter if you might leave Germany",
  "The notary appointment: the two-week draft rule and what to check",
  "The six steps between signing and getting the keys",
]

/******************************************************************************
                              Components
******************************************************************************/

function ChecklistPage() {
  return (
    <div className="mx-auto grid max-w-5xl gap-10 py-4 md:grid-cols-2 md:items-start">
      <div className="space-y-5">
        <h1 className={PAGE_TITLE_CLASS}>
          2026 Expat Checklist for Buying Property in Germany
        </h1>
        <p className="text-lg text-muted-foreground">
          Two pages, in English, with the German terms you will meet. Tick each
          box from budget to keys.
        </p>
        <ul className="space-y-2">
          {INSIDE.map((item) => (
            <li key={item} className="flex items-start gap-2">
              <Check className="mt-1 h-4 w-4 shrink-0" aria-hidden />
              <span>{item}</span>
            </li>
          ))}
        </ul>
        <p className="text-sm text-muted-foreground">
          As of December 2026. General information, not legal, tax or financing
          advice.
        </p>
      </div>
      <LeadMagnetOffer source="checklist_page" />
    </div>
  )
}
