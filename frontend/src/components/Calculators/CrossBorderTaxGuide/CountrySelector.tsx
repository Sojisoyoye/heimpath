/**
 * Country Selector
 * Card with dropdown to select investor's home country
 */

import { Globe } from "lucide-react"
import { useTranslation } from "react-i18next"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { countryName } from "./countryName"
import { COUNTRY_TAX_DATA } from "./countryTaxData"

/******************************************************************************
                              Types
******************************************************************************/

interface IProps {
  selectedCountry: string | null
  onSelect: (code: string) => void
}

/******************************************************************************
                              Components
******************************************************************************/

function CountrySelector(props: Readonly<IProps>) {
  const { selectedCountry, onSelect } = props
  const { t, i18n } = useTranslation("taxGuide")

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Globe className="h-5 w-5" />
          {t("selector.title")}
        </CardTitle>
        <CardDescription>{t("selector.description")}</CardDescription>
      </CardHeader>
      <CardContent>
        <Select value={selectedCountry ?? undefined} onValueChange={onSelect}>
          <SelectTrigger className="w-full sm:w-80">
            <SelectValue placeholder={t("selector.placeholder")} />
          </SelectTrigger>
          <SelectContent>
            {COUNTRY_TAX_DATA.map((country) => (
              <SelectItem key={country.code} value={country.code}>
                {country.flag} {countryName(country, i18n.language)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </CardContent>
    </Card>
  )
}

/******************************************************************************
                              Export
******************************************************************************/

export { CountrySelector }
