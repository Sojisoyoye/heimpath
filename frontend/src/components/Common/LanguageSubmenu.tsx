/**
 * "Language" submenu for the account menu (task #323): English or Deutsch.
 * Rendered only when the German version is switched on.
 */

import { useTranslation } from "react-i18next"

import { LanguageOptions } from "@/components/Common/LanguageSwitch"
import {
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
} from "@/components/ui/dropdown-menu"

function LanguageSubmenu() {
  const { t } = useTranslation()

  return (
    <DropdownMenuSub>
      <DropdownMenuSubTrigger data-testid="language-button">
        {t("language.label")}
      </DropdownMenuSubTrigger>
      <DropdownMenuSubContent>
        <LanguageOptions testIdPrefix="language" />
      </DropdownMenuSubContent>
    </DropdownMenuSub>
  )
}

export { LanguageSubmenu }
