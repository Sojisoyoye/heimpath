/**
 * Country Tax Profile
 * Detailed per-country tax information: DBA treaty, withholding rates,
 * filing requirements, deductible expenses, and deadlines
 */

import { useTranslation } from "react-i18next"

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { countryName } from "./countryName"
import {
  DbaSection,
  DeadlinesSection,
  ExpensesSection,
  FilingSection,
  NotesSection,
  WithholdingSection,
} from "./sections"
import type { ICountryTaxData } from "./types"

/******************************************************************************
                              Types
******************************************************************************/

interface IProps {
  country: ICountryTaxData
}

/******************************************************************************
                              Components
******************************************************************************/

function CountryTaxProfile(props: Readonly<IProps>) {
  const { country } = props
  const { t, i18n } = useTranslation("taxGuide")

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <span className="text-xl">{country.flag}</span>
          {t("profile.title", {
            country: countryName(country, i18n.language),
          })}
        </CardTitle>
        <CardDescription>{t("profile.description")}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <DbaSection code={country.code} dba={country.dba} />
        <WithholdingSection withholding={country.withholding} />
        <FilingSection />
        <ExpensesSection />
        <DeadlinesSection />
        <NotesSection code={country.code} />
      </CardContent>
    </Card>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { CountryTaxProfile }
