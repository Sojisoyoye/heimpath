/**
 * Settings > Profile: the account's language (task #323). Rendered only when
 * the German version is switched on.
 */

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
import { isLocale, SUPPORTED_LOCALES } from "@/i18n"
import { useLanguage } from "@/i18n/useLanguage"

function LanguageSettings() {
  const { t } = useTranslation()
  const { locale, setLanguage, isSaving } = useLanguage()

  return (
    <Card>
      <CardHeader>
        <CardTitle id="language-setting">{t("language.label")}</CardTitle>
        <CardDescription>{t("language.description")}</CardDescription>
      </CardHeader>
      <CardContent>
        <Select
          value={locale}
          disabled={isSaving}
          onValueChange={(value) => {
            if (isLocale(value)) void setLanguage(value)
          }}
        >
          <SelectTrigger
            className="w-48"
            aria-labelledby="language-setting"
            data-testid="language-select"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {SUPPORTED_LOCALES.map((option) => (
              <SelectItem key={option} value={option} lang={option}>
                {t(`language.${option}`)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </CardContent>
    </Card>
  )
}

export { LanguageSettings }
