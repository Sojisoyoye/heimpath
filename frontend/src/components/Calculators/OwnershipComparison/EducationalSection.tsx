/**
 * Educational Section
 * Collapsible card explaining private vs GmbH tax rules in Germany
 */

import { Link } from "@tanstack/react-router"
import { ArrowRight, BookOpen, ChevronDown } from "lucide-react"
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

/** Plain decision factors, in order (education.factors in ownership.json). */
const FACTOR_KEYS = [
  "taxRate",
  "longHold",
  "overhead",
  "distributions",
  "adviser",
] as const

/******************************************************************************
                              Components
******************************************************************************/

function EducationalSection() {
  const { t } = useTranslation("ownership")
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
          {/* Private Ownership */}
          <div className="space-y-2">
            <h4 className="font-semibold text-foreground">
              {t("education.private.title")}
            </h4>
            <div className="rounded-lg bg-muted p-4 space-y-2">
              <p>
                <Trans
                  t={t}
                  i18nKey="education.private.rentalIncome"
                  components={STRONG}
                />
              </p>
              <p>
                <Trans
                  t={t}
                  i18nKey="education.private.capitalGains"
                  components={STRONG}
                />
              </p>
              <p className="text-muted-foreground">
                {t("education.private.suits")}
              </p>
            </div>
          </div>

          {/* GmbH Ownership */}
          <div className="space-y-2">
            <h4 className="font-semibold text-foreground">
              {t("education.gmbh.title")}
            </h4>
            <div className="rounded-lg bg-muted p-4 space-y-2">
              <p>
                <Trans
                  t={t}
                  i18nKey="education.gmbh.rentalIncome"
                  components={STRONG}
                />
              </p>
              <p>
                <Trans
                  t={t}
                  i18nKey="education.gmbh.selling"
                  components={STRONG}
                />
              </p>
              <p>
                <Trans
                  t={t}
                  i18nKey="education.gmbh.distributions"
                  components={STRONG}
                />
              </p>
              <p className="text-muted-foreground">
                {t("education.gmbh.suits")}
              </p>
            </div>
          </div>

          {/* Key Decision Factors */}
          <div className="space-y-2">
            <h4 className="font-semibold">{t("education.factors.title")}</h4>
            <ul className="list-disc pl-5 space-y-1 text-muted-foreground">
              {FACTOR_KEYS.map((key) => (
                <li key={key}>{t(`education.factors.${key}`)}</li>
              ))}
              <li>
                <Trans
                  t={t}
                  i18nKey="education.factors.nonResident"
                  components={{
                    linkTo: (
                      <Link
                        to="/calculators"
                        search={{ tab: "tax-guide" }}
                        className="inline-flex items-center gap-1 font-medium text-primary hover:underline"
                      />
                    ),
                    arrow: <ArrowRight className="h-3 w-3" />,
                  }}
                />
              </li>
            </ul>
          </div>

          <AssumptionsNote>{t("education.assumptions")}</AssumptionsNote>
        </CardContent>
      )}
    </Card>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { EducationalSection }
