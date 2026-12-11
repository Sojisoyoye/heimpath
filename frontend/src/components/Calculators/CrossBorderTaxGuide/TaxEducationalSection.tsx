/**
 * Tax Educational Section
 * Collapsible card explaining key German tax concepts for foreign investors
 */

import { BookOpen, ChevronDown } from "lucide-react"
import { useState } from "react"
import { Trans, useTranslation } from "react-i18next"
import { cn } from "@/common/utils"
import { AssumptionsNote } from "@/components/Common/AssumptionsNote"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"

/******************************************************************************
                              Constants
******************************************************************************/

const STRONG = { strong: <strong /> }

/** Concepts in order (education.* in taxGuide.json): paragraphs, then a note. */
const SECTIONS = [
  {
    title: "education.liability.title",
    paragraphs: [
      "education.liability.unlimited",
      "education.liability.limited",
    ],
    note: "education.liability.option",
  },
  {
    title: "education.afa.title",
    paragraphs: ["education.afa.depreciation", "education.afa.land"],
    note: "education.afa.summary",
  },
  {
    title: "education.soli.title",
    paragraphs: ["education.soli.surcharge", "education.soli.nonResidents"],
    note: "education.soli.corporate",
  },
] as const

/******************************************************************************
                              Components
******************************************************************************/

function TaxEducationalSection() {
  const { t } = useTranslation("taxGuide")
  const [isOpen, setIsOpen] = useState(false)

  return (
    <Card>
      <CardHeader
        className="cursor-pointer"
        onClick={() => setIsOpen((p) => !p)}
      >
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <BookOpen className="h-5 w-5" />
              {t("education.title")}
            </CardTitle>
            <CardDescription>{t("education.description")}</CardDescription>
          </div>
          <ChevronDown
            className={cn(
              "h-5 w-5 text-muted-foreground transition-transform",
              isOpen && "rotate-180",
            )}
          />
        </div>
      </CardHeader>
      {isOpen && (
        <CardContent className="space-y-6 text-sm">
          {SECTIONS.map((section) => (
            <div key={section.title} className="space-y-2">
              <h4 className="font-semibold text-foreground">
                {t(section.title)}
              </h4>
              <div className="rounded-lg bg-muted p-4 space-y-2">
                {section.paragraphs.map((paragraph) => (
                  <p key={paragraph}>
                    <Trans t={t} i18nKey={paragraph} components={STRONG} />
                  </p>
                ))}
                <p className="text-muted-foreground">{t(section.note)}</p>
              </div>
            </div>
          ))}

          <AssumptionsNote>{t("education.assumptions")}</AssumptionsNote>
        </CardContent>
      )}
    </Card>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { TaxEducationalSection }
