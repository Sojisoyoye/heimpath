/**
 * "Language" submenu for the account menu (task #323): English or Deutsch.
 * Rendered only when the German version is switched on.
 */

import { useTranslation } from "react-i18next"

import {
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
} from "@/components/ui/dropdown-menu"
import { isLocale, SUPPORTED_LOCALES } from "@/i18n"
import { useLanguage } from "@/i18n/useLanguage"

function LanguageSubmenu() {
  const { t } = useTranslation()
  const { locale, setLanguage } = useLanguage()

  return (
    <DropdownMenuSub>
      <DropdownMenuSubTrigger data-testid="language-button">
        {t("language.label")}
      </DropdownMenuSubTrigger>
      <DropdownMenuSubContent>
        <DropdownMenuRadioGroup
          value={locale}
          onValueChange={(value) => {
            if (isLocale(value)) void setLanguage(value)
          }}
        >
          {SUPPORTED_LOCALES.map((option) => (
            <DropdownMenuRadioItem
              key={option}
              value={option}
              lang={option}
              data-testid={`language-${option}`}
            >
              {t(`language.${option}`)}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuSubContent>
    </DropdownMenuSub>
  )
}

export { LanguageSubmenu }
